# Handoff do orquestrador — 2026-12-14 (continuação do de 2026-12-13)

Para abrir a próxima sessão do [plano de conclusão](../plano-conclusao-2026-12.md). Estado oficial: [`STATUS.md`](../STATUS.md). Este arquivo diz onde parou depois da B-03, o que espera o dono e a fila dos agentes. As pendências do dono do §3.3 do handoff de 2026-12-13 (D-10, D-11 item 1, F-07, A-06 e as demais) continuam valendo e também não são repetidas aqui: leia aquele §3.3 junto com este arquivo. As regras (§4), o roteiro do orquestrador por item (§5) e os apêndices A e B do [handoff de 2026-12-13](handoff-2026-12-13-orquestrador.md) continuam valendo e não são repetidos aqui. O nome do arquivo traz "13b" porque o prompt de auditoria entregue ao dono o cita assim.

## 1. Onde parou

- Quando este handoff foi escrito, o `main` estava em `1ec3377` (PR #158, B-03); o estado atual é o da linha `main` do `STATUS.md`. CI do `main` verde (run `49274457430`, tentativa 1: 11 jobs success e 1 skipped, 2455 testes, "Piso de cobertura: OK.", "E2E Public" 226 passed e 4 skipped, sem repetição de teste); deployment de Production `8533408155` success.
- **B-03 concluída.** O dono conferiu no chat, em 2026-12-13, as 34 linhas do [pacote de assinatura](../clinical/iter-001-golden-cases-pacote-de-assinatura.md): decisão "aprova"; AC5 "por espécie" aceito; 17 "confere", 14 "confere com observação", 3 "não confere" fora dos ACs 4 e 5 (R-02, R-03, Δ-08). Respostas literais na seção 7 do pacote. Story `ITER-001` em Done (gate do `@qa`, rodada 8, CONCERNS sem bloqueio). A Sprint 1 do plano de iteração está fechada.
- O pós-merge da B-03 (`2a4a398`), este handoff e o [prompt de auditoria](prompt-auditoria-e-mapeamento-2026-12.md) entram no `main` junto com o PR da B-128 (`REL-FIX-088`), o primeiro item da fila a ficar pronto.
- Base de testes: **2455** no `main` em `1ec3377`; **2459** depois da B-128 (gate da `REL-FIX-088`). O número vigente é o da linha `main` do `STATUS.md`.
- Numeração: linhas **B-132 a B-138** em uso (nasceram da B-03); **B-139** em uso (limites e achados do gate da `REL-FIX-088`, B-128); a próxima livre é a **B-140** (as validações da B-126 e da B-129 não criaram linha). Linha **D-12** e linha **F-08** livres. Stories **REL-FIX-086** (B-126), **REL-FIX-087** (B-129) e **REL-FIX-088** (B-128) em uso; a próxima livre é a **REL-FIX-089** (a 076 segue reservada para a B-78).

## 2. O que a B-03 deixou

### 2.1 Decisões novas do dono (story `ITER-001`, "Decisões do dono", D5 a D19)

Dadas na conferência dos golden cases; não mudam o código da `ITER-001`. Resumo (o texto literal está na story e no pacote, seção 7):

- Biblioteca de faixas da literatura como reserva quando o laudo não trouxer faixa ou trouxer faixa inválida, com a fonte mostrada; fonte mestra para bioquímica sérica indicada pelo dono (Kaneko, Harvey e Bruss, 6. ed., 2008); aviso quando a faixa do laboratório diferir da literatura; a biblioteca só é liberada depois de o dono conferir e confirmar.
- Unidade padrão mg/dL, com conversão de µmol/L; BUN convertido em ureia.
- Calculadora de IRA: fora da janela de 48 h a saída é "Não avaliável por este par: intervalo > 48 h"; na queda, "Não atende ao critério: houve queda"; nunca "IRA excluída"; intervalo pela data e hora reais das coletas; zero não é intervalo válido; duas casas decimais com corte para baixo, com o AC4-03 continuando a qualificar.
- As tabelas das seções 3.2 e 3.4 do pacote (faixas e cortes de grau) serão revistas em story futura: divergem das literaturas que o dono usa.
- Os 16 itens da seção 4 do pacote viram story.

**Nenhum valor clínico foi trazido para o repositório.** Faixas, páginas, fatores de conversão e cortes de grau vêm do dono, no chat, quando cada story abrir. O arquivo da obra citada não é gravado no repositório, que é público; a referência bibliográfica está na decisão D5 da story e na linha B-132.

### 2.2 Linhas novas do plano

| Linha | Assunto | Situação |
|---|---|---|
| B-132 | Biblioteca de bioquímica sérica com a fonte mestra | espera o dono enviar faixas e páginas e, depois, confirmar |
| B-133 | Classificação com a biblioteca como reserva e aviso de divergência | espera a B-132 |
| B-134 | Unidade padrão mg/dL e conversão de BUN em ureia | espera o dono informar ou confirmar os fatores |
| B-135 | Calculadora de IRA: saídas, data e hora, intervalo, duas casas | espera as perguntas 1 e 2 abaixo |
| B-136 | Fonte do critério do Δ e cortes de grau da IRA | espera o dono enviar a fonte e os cortes |
| B-137 | SQL de `populate_exam_result_items` | **livre** para os agentes; produção e remoção física só com o dono e runbook |
| B-138 | Texto de demonstração `ProductDemo` (QA-8) | espera o dono decidir manter, trocar ou remover |

B-133, B-134, B-135 e B-136 têm arquivos em comum (entre eles `canonical-observation.ts`, `aki-grading.ts` e `IRACalculator.tsx`; a lista de cada uma está na linha do plano): em sequência, nunca em paralelo. Toda mudança nesses arquivos exige nova conferência do dono das linhas afetadas do pacote.

### 2.3 Perguntas abertas para o dono (story `ITER-001`, logo abaixo das decisões)

1. Calculadora de IRA, quando faltar o horário de uma coleta: mostra "intervalo indeterminado" ou não deixa calcular até o intervalo ser preenchido? (O dono escreveu as duas coisas.) Segura a B-135.
2. As duas casas decimais com corte para baixo valem só para o Δ creatinina ou para todo valor digitado no lançamento de exames, onde hoje três casas são aceitas (D3)? Segura a B-135.
3. T-07 (o dono escreveu que os valores de referência são uma faixa de distribuição normal, não mínimo e máximo): é só um esclarecimento ou o dono quer que a faixa apareça de outro jeito?
4. Exame sem resultado: a tela mantém rótulo e categoria com o valor em branco? A trava T-02 não testa isso e a tela não foi conferida. O dono quer uma conferência própria?

## 3. Auditoria pedida pelo dono

O dono pediu, em 2026-12-13, uma auditoria e um mapeamento para planejar as próximas sprints, com o porquê de cada sugestão. O texto para abrir essa sessão está em [`prompt-auditoria-e-mapeamento-2026-12.md`](prompt-auditoria-e-mapeamento-2026-12.md) e foi entregue ao dono no chat. Pontos de coordenação:

- A sessão de auditoria só lê; entrega dois documentos em `docs/relatorios/` e um PR só de documentação, que **não é mesclado sem o dono dizer**.
- Ela não toca na branch `claude/modest-dijkstra-56jew1` nem no plano. A atualização do plano com o que o dono aprovar é da sessão do orquestrador.
- As sugestões com o porquê de cada uma saem dessa auditoria. Esta sessão não listou sugestão sem evidência levantada.

## 4. Fila dos agentes

Fluxo por item: `@sm` → `@po` → `@dev` → `@qa` → orquestrador. No máximo 3 agentes em paralelo, cada um em worktree próprio, sem push. Um PR por item. Itens do mesmo arquivo nunca em paralelo.

Pedir ao `@po`, já na validação de cada story de teste, o texto exato dos comentários e uma regra de parada para o gate (lição da B-122). O modelo do pedido está na story [`REL-FIX-088`](../stories/REL-FIX-088.guardrail-dos-componentes-pacote-proibido-dentro-de-expressao-no-argumento-do-carregador-so-teste.md), subseção "Textos exatos e regra de parada do gate".

| Ordem | Item | Estado quando o PR da B-128 foi aberto (2026-12-14) |
|---|---|---|
| 1 | B-03 | **Concluída** (PR #158) |
| 2 | A-10 + D-11 itens 2 a 5 | não iniciado; só docs (`@po`, `@analyst`, `@qa` confere). A D-11 (5) recebeu uma frase na B-03 |
| 3 | B-126 (`ci-workflows.test.ts`) | story `REL-FIX-086` validada pelo `@po` (GO 9/10); `@dev` implementando na branch local `local/b126` |
| 4 | B-123 | depois da B-126 (mesmo arquivo) |
| 5 | B-129 (`laudo-items-nao-lista.ts`), depois B-131 | story `REL-FIX-087` validada pelo `@po` (GO 9/10); `@dev` implementando na branch local `local/b129` |
| 6 | B-128 (`erros-nos-componentes.test.ts`), depois B-130 | B-128 implementada (`REL-FIX-088`; gate do `@qa` CONCERNS, não bloqueante), no PR que traz este arquivo. B-130 não iniciada |
| 7 | D-08, depois D-09 | não iniciado |
| 8 | B-124, B-125, B-127 | não iniciado; arquivos diferentes, podem ir em paralelo |
| 9 | F-02 (só planejamento) | não iniciado; confirmar o escopo com o dono antes de implementar. Não é o épico do vínculo tutor→veterinário |
| — | B-137 | livre desde a B-03; entra depois da fila acima |

Os worktrees ficam no diretório temporário da sessão e **não sobrevivem a ela**: o que não foi mesclado nem enviado se perde. Se a próxima sessão não encontrar no `main` as stories `REL-FIX-086` e `REL-FIX-087`, recomeça a B-126 e a B-129 pelo `@sm`. O estado de cada item depois deste arquivo é o da linha do item no plano.

Bloqueados: a tabela do §3.2 do handoff de 2026-12-13 continua valendo, somada às linhas B-132 a B-136 e B-138 (§2.2).

## 5. Lição desta sessão

Interromper a sessão enquanto um agente roda em segundo plano cancela o agente, e ele não pode ser retomado. Na B-03, um `@po` foi cancelado assim e a sessão ficou horas esperando um aviso que não viria. Antes de dizer ao dono que um agente "está rodando", conferir a data da última alteração no worktree; depois de qualquer interrupção, conferir os agentes e relançar o que foi cancelado (o sistema exige que o dono peça o relançamento).
