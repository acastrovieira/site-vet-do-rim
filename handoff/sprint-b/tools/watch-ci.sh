#!/bin/bash
# uso: watch-ci.sh <evento> <prefixo do sha> <dir de saída>
EV=$1; SHA=$2; D=$3; R=repos/acastrovieira/site-vet-do-rim
cd /home/user/site-vet-do-rim; mkdir -p $D
RID=""; until [ -n "$RID" ] && [ "$RID" != "null" ]; do sleep 10; RID=$(gh api "$R/actions/workflows/ci.yml/runs?per_page=10&event=$EV" --jq "[.workflow_runs[] | select(.head_sha|startswith(\"$SHA\"))][0].id"); done
echo "run $RID"
until [ "$(gh api $R/actions/runs/$RID --jq .status 2>/dev/null)" = "completed" ]; do sleep 45; done
gh api $R/actions/runs/$RID --jq '[.event,.head_sha[0:7],.status,.conclusion,.run_attempt]|@tsv'
gh api "$R/actions/runs/$RID/jobs?per_page=100" --jq '.jobs[]|[.id,.name,.conclusion,((.steps[]?|select(.name|startswith("Upload Playwright rastro"))|.conclusion) // "-"),(if .completed_at then ((.completed_at|fromdate)-(.started_at|fromdate)) else "-" end)]|@tsv' | while IFS=$'\t' read -r id name concl up dur; do f=""; case "$name" in "E2E Public"*|"E2E Smoke"*) gh api $R/actions/jobs/$id/logs > $D/$id.log 2>/dev/null; f="$(grep -oE "[0-9]+ (flaky|passed|failed|skipped)" $D/$id.log | sort -u | tr '\n' ' ')"; grep -A6 "Tentativas que falharam" $D/$id.log | cut -c30-300 | head -8;; esac; echo "$name | $concl | upload=$up | ${dur}s | $f"; done
echo "--- artefatos"; gh api "$R/actions/runs/$RID/artifacts?per_page=100" --jq '.artifacts[]|[.id,.name,.size_in_bytes]|@tsv'
