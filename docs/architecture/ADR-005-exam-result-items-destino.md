# ADR-005 — Destino de `exam_result_items` (decisão D4 da ITER-002)

- **Status:** Decidida pelo @data-engineer (Dara) em 2026-12-01, por delegação do orquestrador (a story previa proposta do @architect), e revisada pelo squad db-sage na mesma data. A parte não destrutiva (parar de escrever) vale para a ITER-002; qualquer remoção física depende de confirmação explícita do dono e **não** está autorizada por este documento.
- **Story:** `docs/stories/ITER-002.fluxo-laudo-ia.md` (AC13, decisão D4)
- **Relacionados:** ADR-001 (tenancy por clínica), ADR-003 §3 itens 5-7 (achados sobre `exam_result_items`)

## 1. Contexto

`public.exam_result_items` (migration `20260823000200_exam_result_items.sql`) é preenchida por `populate_exam_result_items(p_laudo_id)` (versão vigente em `20260830000000_sprint0_tenancy_fks_rls_and_remediation.sql`), chamada hoje em três lugares, sempre como "melhor esforço" (falha só gera log):

- `supabase/functions/parse-laudo/index.ts` (depois do `finalize_laudo_ia`);
- `web/src/app/api/laudos/[id]/results-local/route.ts:184`;
- `web/src/app/api/lab/pacientes/[petId]/exames-manuais/route.ts:141`.

Evidência levantada:

1. **Escrita e nunca lida pelo app.** Nenhuma rota, componente ou export lê a tabela; `web/src/app/api/lab/export/route.ts:28` registra que evita depender dela. A evolução, os gráficos e o export leem `laudos_pdf.resultado_ia`.
2. **Custo:** até 25 linhas por laudo e 5 índices, sem consumidor.
3. **Processamento clínico embutido.** A função grava unidades fixas (por exemplo `×10⁶/µL`) e faixas de referência por espécie, e classifica `normal/alto/baixo` (ADR-003 §3 item 7). Isso é escopo da Sprint 1 (referências clínicas) e contradiz o AC11 desta story, em que a unidade de cada analito vem da revisão humana.
4. **Tenancy herdada frágil** (ADR-003 §3 itens 5 e 6): a política de leitura nasceu por papel global; as correções forward de tenancy não a tornam fonte de verdade revisada.
5. **Exige `concluido`.** Com o novo estado `aguardando_revisao` (D3), a chamada feita pela Edge Function logo após o `finalize` passa a falhar com `laudo_not_concluded` (inofensivo, mas é ruído).

## 2. Decisão

**`exam_result_items` deixa de ser escrita. Não é fonte de verdade.** A fonte de verdade continua sendo `laudos_pdf.resultado_ia` (revisado por humano, com `unidades`).

- As RPCs novas da ITER-002 (`save_local_laudo_result`, `create_manual_lab_exam`, `confirm_laudo_ia_review`) **não** chamam `populate_exam_result_items`.
- O @dev remove as três chamadas listadas acima (Edge Function e duas rotas).
- Nenhuma migration desta story contém `DROP TABLE`, `DROP FUNCTION populate_exam_result_items` ou `TRUNCATE`. A tabela, a função e os dados existentes ficam como estão.

## 3. Por que não "fonte de verdade"

Torná-la fonte de verdade exigiria: RLS por `clinic_id` + membership revalidada, leitura pelo app, unidades vindas da revisão (não fixas), remoção das faixas e classificações clínicas embutidas (Sprint 1) e backfill a partir de laudos revisados. É uma story própria, sem demanda de produto hoje. Parar de escrever não destrói nada, mas **não é reversível de graça**: os laudos concluídos depois desta decisão não terão linhas na tabela, e voltar a usá-la exigiria um backfill a partir de `laudos_pdf.resultado_ia` (já revisado, com `unidades`). Manter a escrita perpetua dado clínico não revisado numa tabela sem leitor.

## 4. Remoção física (opcional, pendente do dono)

Só com confirmação explícita do dono, em story própria e pelo runbook:

1. Conferir somente leitura: nenhuma chamada a `populate_exam_result_items` no código implantado; contagem de linhas da tabela (só `count(*)`).
2. Backup lógico da tabela (`pg_dump --table=public.exam_result_items`) guardado fora do Supabase. Não criar tabela de backup no banco.
3. Migration nova com `DROP FUNCTION public/private.populate_exam_result_items(uuid)` e `DROP TABLE public.exam_result_items`.
4. Rollback: restaurar o dump e reaplicar as definições de `20260823000200` e a versão vigente da função.

Esse passo **não** faz parte da ITER-002 e está marcado como opcional no runbook `docs/runbooks/iter-002-aplicacao-producao.md`.

## 5. Consequências

- Laudos novos não geram linhas em `exam_result_items`; as linhas antigas ficam congeladas.
- O teste pgTAP `laudo_ia_flow_behavior_test.sql` confere que as RPCs novas não escrevem na tabela.
- Reverter a decisão = voltar a chamar a função (sem mudança de schema) **e** fazer backfill dos laudos concluídos no intervalo, já que a tabela fica sem as linhas deles. Esse backfill teria de ler as unidades revisadas, não as fixas da função atual.
