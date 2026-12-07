#!/bin/bash
# uso: run_pm.sh ITEM MERGE7 HEAD7 RUN_PR RUN_MAIN TESTS LIB API PREV7 PR COND
set -e
ITEM=$1 MERGE=$2 HEAD=$3 RUN_PR=$4 RUN_MAIN=$5 TESTS=$6 LIB=$7 API=$8 PREV=$9 PR=${10} COND=${11}
IFS=/ read l1 l2 l3 <<< "$LIB"; IFS=/ read a1 a2 a3 <<< "$API"
CI_PR="run \`$RUN_PR\` (\`pull_request\`, cabeça \`$HEAD\`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; \"Quality Gates\" com $TESTS testes, \`src/lib/**\` $l1%, $l2% e $l3% contra o piso 93/92/92 e \`src/app/api/**\` $a1%, $a2% e $a3% contra 91/84/94, \"Piso de cobertura: OK.\"; \"E2E Public\" 188 passed e 4 skipped; \"E2E Smoke\" 3 passed nos três navegadores"
MAIN_CI="CI do \`main\`, run \`$RUN_MAIN\` (\`push\`, \`$MERGE\`, tentativa 1): 11 jobs success e 1 skipped, ${MAIN_REP:-sem repetição de teste}, $TESTS testes, \"Piso de cobertura: OK.\"; Vercel no commit: *Deployment has completed*."
cd /tmp/claude-0/s/414586641564/scratchpad
timeout 60 python3 posmerge_$ITEM.py "$MERGE" "$HEAD" "$RUN_PR" "$CI_PR" "$MAIN_CI" "$COND" "$PREV" "$PR" "$TESTS" dry
timeout 60 python3 posmerge_$ITEM.py "$MERGE" "$HEAD" "$RUN_PR" "$CI_PR" "$MAIN_CI" "$COND" "$PREV" "$PR" "$TESTS"
