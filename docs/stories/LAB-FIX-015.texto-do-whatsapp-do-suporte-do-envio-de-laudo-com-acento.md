# LAB-FIX-015 — Texto pronto do WhatsApp do botão "Falar com suporte" do envio de laudo com acento ("Olá" e "Não", não "Ola" e "Nao")

**Status:** Done (2026-12-07; mesclada pelo PR #92, merge `246646c`; gate do `@qa` PASS; CI do PR: run `47867330712` (`pull_request`, cabeça `916abce`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1654 testes, `src/lib/**` 94.62%, 94.07% e 94.62% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores.)
**Tipo:** correção de texto (SDC), uma linha de código e um guardrail novo · **Data:** 2026-12-07 · **Validação:** GO 9/10 pelo `@po` (Pax), 2026-12-07
**Origem:** item **B-64** de `docs/plano-conclusao-2026-12.md:124` ("Texto pronto do WhatsApp no botão 'Falar com suporte' do envio de laudo (`web/src/components/lab/LaudoUploader.tsx:40-42`, usado em `:887`, no alerta de falha do envio) sai sem acento ... Acentuar só 'Olá' e 'Não', sem mudar palavras, pontuação, o número nem o `encodeURIComponent` ... Baixa prioridade"), aberto na validação da `REL-FIX-021` pelo `@po` (`docs/stories/REL-FIX-021.mensagens-de-erro-compartilhadas-em-src-lib-com-acento.md`, "Fora de escopo" e pergunta 2 ao dono).
**Dependência:** nenhuma (o plano marca "—"). Árvore do levantamento: `07fd286` (= `main`), worktree `wt-b64`, branch `local/b64`.
**Executor:** `@dev` · **Gate:** `@qa` · **Estimativa:** P, 0,1 dia (a do plano). Sem banco, sem migration, sem rota, sem E2E novo.

## Problema

**Em linguagem simples.** Quando o envio de um laudo falha, a tela mostra um aviso em vermelho com o botão "Falar com suporte". Ao clicar, o WhatsApp abre com uma mensagem já escrita, pronta para o usuário só apertar "enviar". Essa mensagem sai sem acento: "Ola!" em vez de "Olá!" e "Nao enviarei" em vez de "Não enviarei". Quem recebe no suporte lê um texto com erro de português, vindo de uma plataforma clínica. O botão flutuante do site já abre o WhatsApp com "Olá!" acentuado; os dois textos hoje não seguem o mesmo padrão.

**No código (árvore `07fd286`).**

- `web/src/components/lab/LaudoUploader.tsx:40-42` declara a constante `SUPPORT_HREF`, um *template literal* de três linhas:
  - `:40`: `const SUPPORT_HREF = ` + crase + `https://wa.me/<número de hoje>?text=${encodeURIComponent(`. O domínio é `wa.me`, o número fica escrito direto na URL (**o número de hoje**, sem constante) e o parâmetro é `text`.
  - `:41`: o texto, um literal de aspas simples, só ASCII (121 caracteres, 121 bytes em UTF-8; conferido por execução): `Ola! Tive uma falha ao processar um laudo no Lab Evolution e preciso de suporte. Nao enviarei dados do paciente por aqui.`
  - `:42`: `)}` + crase, que fecha o `encodeURIComponent` e o *template*.
- O texto vira link por `encodeURIComponent`: espaços viram `%20`, `!` e `.` ficam como estão. O trecho codificado de hoje, conferido por execução, é `Ola!%20Tive%20uma%20falha%20ao%20processar%20um%20laudo%20no%20Lab%20Evolution%20e%20preciso%20de%20suporte.%20Nao%20enviarei%20dados%20do%20paciente%20por%20aqui.`
- Uso: `LaudoUploader.tsx:887` (`href={SUPPORT_HREF}`), único uso da constante em `web/src` e em `web/tests` (`grep -rn SUPPORT_HREF web/src web/tests`: só `:40` e `:887`). O `<a>` está no alerta de erro (`errorMsg`, `:871-897`), com `target="_blank"`, `rel="noopener noreferrer"` e o rótulo "Falar com suporte" (`:893-894`).
- Texto depois da correção, conferido por execução: 121 caracteres e 123 bytes (cada acento ocupa dois bytes em UTF-8), já em NFC. Trecho codificado: `Ol%C3%A1!%20...%20N%C3%A3o%20enviarei%20...`. Se o acento fosse escrito como letra mais acento combinante (NFD), o link sairia `Ola%CC%81!`: renderiza igual na tela e é outra sequência de bytes, por isso o AC4.

**O que o botão flutuante usa (confirma a afirmação do plano).** `web/src/components/marketing/WhatsAppFloat.tsx:20` guarda o número em `const phone` (o mesmo número de hoje, igual letra a letra ao de `LaudoUploader.tsx:40`), `:22` tem `'Olá! Vim pelo site do Vet do Rim e gostaria de saber mais sobre os serviços.'` com acento, e `:24` monta `https://wa.me/${phone}?text=${message}` com `message = encodeURIComponent(...)` (`:21`). Também usam o mesmo número, sem texto pronto: `web/src/components/marketing/Footer.tsx:126` e `web/src/components/marketing/home/HeroSection.tsx:132` (`https://wa.me/<número>` sem `?text=`).

## Valor

O texto é o primeiro contato de quem teve um problema com o laudo. Sem acento parece descuido e destoa do resto da tela, que já é acentuado (o alerta ao lado diz "O PDF já está salvo. Não o envie novamente", `:883`). A mudança não altera o que o texto diz nem o destino do link.

## Levantamento (por leitura e por execução, árvore `07fd286`, 2026-12-07)

**Como li.** (1) `grep -rn` por `wa.me`, `mailto:`, `text=`, `subject=`, `body=` e `SUPPORT_HREF` em `web/src` e `web/tests`; (2) varredura de literais de texto (aspas simples, duplas e crase) e de texto de JSX com palavras comuns sem acento (`Ola`, `Nao`, `nao`, `voce`, `informacoes`, `atencao`, `sera`, `ja`, `tambem`, `invalido`, `obrigatorio`, `endereco`, `usuario`, `senha`, `codigo`, `servico`, `medico`, `clinica`) em `web/src/**/*.ts` e `*.tsx`; (3) leitura de cada acerto.

**Textos prontos de WhatsApp, e-mail ou suporte em `web/src`:**

| Onde | O que é | Acento |
|---|---|---|
| `components/lab/LaudoUploader.tsx:40-42` | texto pronto do WhatsApp do envio de laudo | **sem acento: é a B-64, entra nesta story** |
| `components/marketing/WhatsAppFloat.tsx:20-24` | texto pronto do WhatsApp do botão flutuante | com acento ("Olá!", "serviços") |
| `components/marketing/Footer.tsx:126` e `home/HeroSection.tsx:132` | link `wa.me` sem texto pronto | sem texto, nada a acentuar |
| `components/marketing/Footer.tsx:101` | `mailto:` sem assunto nem corpo | sem texto, nada a acentuar |

Não há outro texto pronto de WhatsApp ou e-mail em `web/src`. A constante `SUPPORT_HREF` não é usada em outro lugar, então **só o texto da B-64 entra**.

**Textos sem acento achados fora da B-64 (não entram nesta story):**

| Onde | Texto | Por que fica fora |
|---|---|---|
| `app/api/cron/keep-alive/route.ts:55` | `'Servico indisponivel por configuracao incompleta.'` (corpo JSON de 503) | rota de cron (exige `CRON_SECRET`), lida por máquina; já declarada fora da B-59 em `REL-FIX-021` |
| `app/api/cron/keep-alive/route.ts:138` e `:184` | `... nao configurada. Query real impossivel.` e `... Ping da API REST impossivel.` (campo `message` do relatório do cron) | idem |
| `lib/supabase/service.ts:21` | `'SUPABASE_SERVICE_ROLE_KEY ou NEXT_PUBLIC_SUPABASE_URL nao configurados nesta instancia.'` (`throw new Error`, só no servidor) | erro de configuração, não chega ao usuário |
| `lib/blog.ts:35`, `:58` | `'Frontmatter ausente ou invalido no post MDX.'`, `'Nome de arquivo invalido no diretorio de posts.'` | exceção de build/servidor |
| `lib/blog.ts:80`, `:85`, `:88` | `'Post nao encontrado.'` (três vezes) | exceção lançada por `getPostBySlug`; `app/blog/[slug]/page.tsx:24` e `:50` a chamam; **o que a página faz com a exceção não foi lido** (ver "Não conferido") |

Os dois últimos grupos já constavam como fora de escopo na `REL-FIX-021`; `blog.ts:80`, `:85` e `:88` são achados novos desta varredura (a `REL-FIX-021` cita só `:35` e `:58`). Nenhum deles é texto de WhatsApp, e-mail ou suporte.

Acertos que **não são texto** (chaves, valores de enumeração, nomes de coluna), descartados: `'endereco'` em `app/api/tutores/route.ts:88`, `app/api/tutores/[id]/route.ts:30`, `:104`, `:119`, `:123`, `app/lab/tutores/novo/TutorForm.tsx:72`, `:213-218`, `app/lab/tutores/[id]/page.tsx:59`; `'nao'` e `'nao-avaliado'`/`'nao-proteinurico'` como valor interno em `lib/tfg-calculator.ts`, `lib/iris-staging.ts:124`, `lib/reposicao-eletrolitica-calculator.ts:112`, `:272` e `components/ferramentas/ReposicaoEletroliticaCalculator.tsx:312` (o rótulo exibido vem de `T[...]`); os rótulos de `IRISStagingModel.tsx:56-67` já têm acento ("Não proteinúrico", "Não avaliado"). Os `<h1>` "Nova senha" e "Recuperar senha" são palavras que não levam acento.

**Destino do que ficou fora.** Um único achado de plano, **linha nova B-77** (nota de divergência: o plano termina em B-72 nesta árvore; o número B-77 foi o pedido pelo orquestrador e fica a cargo dele conferir contra as outras linhas em andamento). Texto proposto, **só para o `@po` e o dono decidirem se vale** (**superado pela D5 do `@po`: não vira linha**; a lista de `keep-alive` abaixo também estava incompleta, ver "Pendências registradas"):

> | B-77 | Textos sem acento fora da interface (resíduo da varredura da `LAB-FIX-015`): `web/src/app/api/cron/keep-alive/route.ts:55`, `:138`, `:184` (corpo e `message` do cron), `web/src/lib/supabase/service.ts:21` e `web/src/lib/blog.ts:35`, `:58`, `:80`, `:85`, `:88` (exceções do servidor). Acentuar só o texto, sem mudar chave, código de erro, status HTTP nem o nome da variável de ambiente; antes, ler o que `app/blog/[slug]/page.tsx:24` e `:50` fazem com a exceção, para saber se o texto chega à tela. Baixa prioridade; nenhum desses textos é lido pelo usuário final (a confirmar nos de blog) | `@sm` `@po` `@dev` `@qa` | — | 0,25 d | Teste de igualdade por texto; `lint`, `typecheck` e `test` verdes |

## Comportamento esperado

1. Ao clicar em "Falar com suporte" (`LaudoUploader.tsx:887`), o link aberto tem o mesmo domínio, o mesmo número, o mesmo parâmetro `text` e o texto decodificado `Olá! Tive uma falha ao processar um laudo no Lab Evolution e preciso de suporte. Não enviarei dados do paciente por aqui.` (só as letras "á" e "ã" mudam; nenhuma palavra, pontuação ou espaço muda).
2. O texto continua passando por `encodeURIComponent` e continua sem dado do paciente (diz que **não** enviará dados do paciente).
3. Nenhuma outra linha do componente muda.

## Critérios de Aceitação

Teste novo: `web/tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts` (guardrail de fonte; ver "Como o teste alcança o texto"). O texto esperado e as letras acentuadas são escritos **à mão no teste, com escapes** (`\u00e1` e `\u00e3`), para que nenhum editor ou normalizador troque a forma sem o teste ver.

1. **AC1 (texto decodificado, por igualdade).** O teste lê `web/src/components/lab/LaudoUploader.tsx`, monta o link de `SUPPORT_HREF` e exige, por `assert.equal`, que `new URL(href).searchParams.get('text')` seja exatamente `Olá! Tive uma falha ao processar um laudo no Lab Evolution e preciso de suporte. Não enviarei dados do paciente por aqui.` (escrito no teste com `'Ol\u00e1! ... N\u00e3o enviarei ...'`). Falha na base `07fd286` (devolve "Ola!" e "Nao") e passa depois.
2. **AC2 (estrutura preservada: `encodeURIComponent` e uso do botão).** O teste exige, por AST: (a) existe **uma** declaração `SUPPORT_HREF` no arquivo, de nível superior; (b) o inicializador é um *template literal* com **um** trecho `${...}` e cauda vazia; (c) a expressão do trecho é uma chamada a `encodeURIComponent` com **um** argumento que é literal de texto; (d) o início do *template* casa `^https://wa\.me/\d+\?text=$`; (e) há **um** `href={SUPPORT_HREF}` no arquivo. Falha se o `encodeURIComponent` for removido, se o parâmetro deixar de ser `text`, se a constante for duplicada ou deixar de ser usada.
3. **AC3 (domínio e número iguais aos de hoje, sem escrever o número no teste).** Protocolo `https:` e `host` `wa.me`; o número do link (grupo de dígitos do AC2 (d)) é **igual**, por `assert.equal`, ao número lido de `WhatsAppFloat.tsx` (`const phone = '...'`), o outro link `wa.me` com texto pronto (D6 do `@po`: `Footer.tsx` e `HeroSection.tsx` não entram no teste). Nenhum dígito de telefone aparece no teste, na story, em log ou em relatório. Limite declarado: trocar o número **nos dois arquivos ao mesmo tempo** passa neste teste; contra isso vale a conferência do `@dev` e do `@qa`: `git diff 07fd286 -- web/src/components/lab/LaudoUploader.tsx` não pode tocar `:40` nem `:42`, e `:41` só difere nas duas letras (AC5).
4. **AC4 (NFC).** O literal de `:41` é igual a `literal.normalize('NFC')` e **não** contém U+0301 nem U+0303; contém U+00E1 (á) e U+00E3 (ã) como caracteres compostos, nas duas palavras. O trecho codificado do link contém `%C3%A1` e `%C3%A3` e não contém `%CC%81` nem `%CC%83`.
5. **AC5 (diff mínimo).** `git diff --stat 07fd286 -- web/src` do `@dev` mostra **um** arquivo, `LaudoUploader.tsx`, com **1 inserção e 1 remoção** (a linha `:41`); `:40` e `:42` ficam byte a byte iguais; a diferença de `:41` é só `Ola`→`Olá` e `Nao`→`Não`. Nenhum outro arquivo de `web/src`, `supabase/`, `web/src/app/api/` ou `web/tests/e2e/` muda.
6. **AC6 (o detector se prova).** O teste tem um caso de autoteste com duas amostras de código-fonte em texto: a amostra **sem acento** (a de hoje) é reprovada pelo mesmo detector e a **com acento** é aprovada (como o AC11 (h) da `REL-FIX-021`). Além disso, o `@dev` registra no Dev Agent Record a saída vermelha do teste contra `07fd286` e a verde depois (passo T2 e T4).
7. **AC7 (guardrail dentro das regras do diretório).** O arquivo novo começa com o cabeçalho de quatro linhas dos guardrails e importa em tempo de execução só `node:*` e `typescript` (`guardrails-sem-import.test.ts` continua verde); é descoberto pelo glob `tests/unit/**/*.test.ts` do `npm test`.
8. **AC8 (gate).** `npm run lint`, `npm run typecheck` e `npm test` verdes na raiz, sem teste existente editado (ver "Testes existentes").
9. **AC9 (invariantes).** Sem PII e sem número de telefone em teste, fixture, log ou story; nenhuma mudança de autorização, de dado, de rota ou de migration; o texto continua dizendo que não envia dados do paciente.

## Como o teste alcança o texto (alternativas e recomendação)

`SUPPORT_HREF` é constante de módulo de um componente `'use client'` `.tsx`, **sem `export`** (o único `export` do arquivo é `LaudoUploader`, `:99`). O `npm test` roda `node --experimental-strip-types` (`web/scripts/run-unit-tests.mjs`), que não carrega `.tsx` nem o alias `@/` do componente (`:6`, `:7`), e os guardrails de `tests/unit/guardrails/` **não podem importar `src/`** (`guardrails-sem-import.test.ts`). Alternativas:

| # | Alternativa | Prós | Contras |
|---|---|---|---|
| A | **Guardrail de fonte por AST** (`typescript`, como `mensagens-de-erro-com-acento.test.ts`): achar `SUPPORT_HREF`, ler cabeça, literal e cauda do *template*, montar o link e comparar o texto decodificado | Não muda a estrutura do componente (diff de 1 linha); usa o padrão já existente do diretório; mata os 6 mutantes pedidos | Não executa o componente: monta o link a partir das partes lidas (o AC2 prende a forma, para a montagem não divergir do código real); depende da forma `template + encodeURIComponent` |
| B | Extrair um módulo `web/src/lib/lab/<nome>.ts` (função ou constante) e testá-lo por importação em `tests/unit/` | Teste executa o código real, sem AST | Muda a estrutura do componente (import novo, constante movida), cria arquivo novo em `src/lib` (entra na cobertura e no piso), aumenta o diff; foge de "acentuar só ..." e do "diff mínimo" |
| C | Exportar `SUPPORT_HREF` do próprio `.tsx` e importá-lo | Diff pequeno | **Inviável:** o teste não carrega `.tsx` nem `@/lib/supabase/client` sob `--experimental-strip-types`, e o guardrail não pode importar `src/` |
| D | Renderizar o componente e ler o `href` | Prova a tela | Exige React DOM, mocks do Supabase e do `next/navigation` que o projeto não tem nos testes unitários; custo desproporcional para 0,1 dia |

**Recomendação do `@sm`: A.** Foi prototipada neste levantamento fora do repositório (cópia do componente na base e com as duas letras trocadas): o detector reprova a base e aprova a versão corrigida. A decisão D1 abaixo deixa o `@po` trocar por B se quiser execução real do código.

## Testes existentes que tocam o texto atual

Conferido por `grep -rn` em `web/tests` e por execução:

- **Nenhum teste afirma "Ola", "Nao enviarei", o link codificado, o número ou `SUPPORT_HREF`** (`grep -rn "SUPPORT_HREF\|Tive uma falha\|Falar com suporte" web/tests`: sem acerto; o e2e `web/tests/e2e/public-flows.spec.ts:110` só aceita que um link comece com `https://wa.me` e roda em páginas públicas, não no envio de laudo).
- **Guardrails que leem `LaudoUploader.tsx` como texto**, nenhum olha a constante nem o texto:
  - `web/tests/unit/guardrails/ui-e-textos.test.ts:299` (`aiQuotaStatus !== 'ready'`, `setAiQuotaStatus('error')` e `}, [pdfUrl])`), `:369` (`InFlightRef.current`) e `:590` (ordem `<LaudoUploader` antes de `<ManualExamForm`, na página de laudos);
  - `web/tests/unit/guardrails/sql-e-migrations.test.ts:228` (reserva antes do upload, sem `insert` em `laudos_pdf`) e `:264` ("1. Enviar PDF ao histórico", "2. Analisar com IA e gerar tabela", `router.refresh()`, "Ver tabela evolutiva do paciente");
  - `web/tests/unit/guardrails/leitura-local-erros.test.ts:339` e `:557` (tags `<LaudoUploader />` na página, não o arquivo do componente);
  - `web/tests/unit/laudo-reservation-contracts.test.ts:13` (só um comentário que cita o componente).
- `web/tests/unit/guardrails/mensagens-de-erro-com-acento.test.ts:17-37` tem lista fechada de 20 arquivos e **não inclui** `LaudoUploader.tsx`; por isso não o vigia. Não ampliar a lista nesta story (D3 abaixo).
- Baseline por execução na árvore `07fd286`: `node --experimental-strip-types --test` sobre `ui-e-textos`, `sql-e-migrations`, `leitura-local-erros`, `mensagens-de-erro-com-acento` e `guardrails-sem-import`: 72 testes, 72 passam, 0 falham.

**O que pode ser editado e por quê:** **nenhum teste existente**. Nenhum prende o texto atual, e editar guardrail alheio ampliaria o escopo. O `@dev` só **cria** `web/tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts`. Se algum teste existente falhar depois da troca, é regressão do diff (a troca é só de letras) e deve ser investigada, não ajustada.

## Mutantes que `@dev` e `@qa` devem matar

Cada um é aplicado só em `web/src/components/lab/LaudoUploader.tsx` (cópia de trabalho, revertida depois); o teste novo deve falhar. **Obrigatórios (D4 do `@po`): M1, M2, M3, M5, M8, M9 e M10** (texto, NFC, número, domínio e codificação). M4, M6, M7, M11, M12, M13 e M14 ficam **opcionais**: repetem o que M1 a M3 e M5 já provam ou prendem a forma pelo AC2, que já é exigido por asserção direta.

| # | Mutante em `:40-42` | Falha esperada |
|---|---|---|
| M1 | só "Olá" acentuado ("Nao" fica) | AC1 |
| M2 | só "Não" acentuado ("Ola" fica) | AC1 |
| M3 | "Olá" com a + U+0301 (NFD), "Não" composto | AC1 e AC4 |
| M4 | "Não" com a + U+0303 (NFD), "Olá" composto | AC1 e AC4 |
| M5 | ponto final removido (`...por aqui`) | AC1 |
| M6 | `!` removido depois de "Olá" | AC1 |
| M7 | uma palavra trocada ("Lab Evolution" por outro nome, ou "preciso de" por "precisamos de") | AC1 |
| M8 | um dígito do número trocado em `:40` | AC3 |
| M9 | domínio trocado (`api.whatsapp.com`) | AC2 (d) e AC3 |
| M10 | `encodeURIComponent` removido (texto cru no *template*) | AC2 (c) |
| M11 | `text=` trocado por `message=` | AC2 (d) |
| M12 | `href={SUPPORT_HREF}` trocado por outro valor (constante sem uso) | AC2 (e) |
| M13 | segunda declaração `SUPPORT_HREF` com o texto antigo | AC2 (a) |
| M14 | acento no literal certo, mas o `href` do `<a>` apontando para literal sem acento | AC2 (e) |

**Não morre por desenho (declarado):** trocar o número **igualmente** em `LaudoUploader.tsx` e `WhatsAppFloat.tsx` (é mudança legítima de número); coberto pela conferência manual do AC3.

## Tarefas (ordem TDD)

- [x] **T1.** Reler `LaudoUploader.tsx:36-44` e `:871-897` e confirmar que a árvore ainda é a do levantamento (`git diff 07fd286 -- web/src/components/lab/LaudoUploader.tsx` vazio ou sem tocar `:40-42`).
- [x] **T2 (vermelho).** Criar `web/tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts` com AC1 a AC4, AC6 e AC7. Rodar contra a base e registrar que **AC1 falha** (e só ele, mais o AC4 que exige U+00E1/U+00E3) com o código de hoje. Se o teste passar na base, ele está errado.
- [x] **T3.** Conferir o autoteste do AC6 (amostra sem acento reprovada, com acento aprovada) e a regra de importação (`guardrails-sem-import.test.ts` verde com o arquivo novo).
- [x] **T4 (verde).** Editar **só** `LaudoUploader.tsx:41`: `Ola`→`Olá` e `Nao`→`Não`, caracteres compostos (U+00E1 e U+00E3). Rodar o teste novo: verde. Conferir `git diff --stat`: 1 arquivo de `src`, 1 inserção e 1 remoção (AC5).
- [x] **T5.** Aplicar os mutantes obrigatórios M1, M2, M3, M5, M8, M9 e M10 (um de cada vez, revertendo; D4 do `@po`), registrar no Dev Agent Record qual asserção falhou em cada um. Os demais são opcionais.
- [x] **T6.** Gate local: `npm run lint`, `npm run typecheck` e `npm test` na raiz (AC8); `npm run check:coverage` conforme o CI, sem violação (o guardrail não conta para a cobertura).
- [x] **T7.** Marcar os checkboxes, preencher a File List real, o Dev Agent Record e o Change Log. Não editar o plano (só o orquestrador). `git push` e PR são do `@devops`.

## Riscos

| Risco | Efeito | Mitigação |
|---|---|---|
| O teste prende a **forma** de `SUPPORT_HREF` (template + `encodeURIComponent`) | Refatorar o componente (por exemplo a linha D-04, "Quebrar `LaudoUploader.tsx`") ou extrair a constante quebra o guardrail | Mensagem de falha do teste diz onde a constante estava e o que atualizar; ao extrair, o `@dev` da refatoração migra o teste para a alternativa B |
| Editor ou formatador normaliza o "á" para NFD ao salvar | Texto vira letra + acento combinante, invisível na tela | AC4; o texto esperado no teste usa escapes `\u00e1` e `\u00e3` |
| O número está escrito em quatro arquivos (D6) | Mudar o número só em `LaudoUploader.tsx` ou só em `WhatsAppFloat.tsx` reprova o AC3 | É o efeito desejado; o aviso do teste diz para atualizar os dois (e conferir `Footer.tsx` e `HeroSection.tsx` à mão) |
| Conflito de *merge* com outra story que mexa em `LaudoUploader.tsx` (992 linhas) | Rebase | O diff é de uma linha; nenhuma outra linha do plano atual toca o arquivo além de D-04 (`docs/plano-conclusao-2026-12.md:151`, `@architect`) |
| O WhatsApp tratar o texto acentuado de forma diferente | Mensagem com caractere trocado na caixa | Não conferido (ver abaixo); `encodeURIComponent` produz UTF-8 padrão, o mesmo que o botão flutuante já envia com "Olá" e "serviços" |

## Fora de escopo

- Mudar a redação, a pontuação, o nome do produto ("Lab Evolution") ou o número; unificar o número em uma constante única (hoje em quatro arquivos).
- Texto do botão flutuante, do rodapé e da página inicial (já corretos ou sem texto).
- Acentuar `cron/keep-alive`, `service.ts` e `blog.ts` (D5 do `@po`: não vira linha do plano; ver "Pendências registradas").
- Estender `mensagens-de-erro-com-acento.test.ts` ou criar varredura geral de texto sem acento em `web/src`.
- Alterar o aviso do alerta ("Evite enviar dados sensíveis pelo WhatsApp") ou o fluxo de erro do envio.
- Refatorar ou dividir `LaudoUploader.tsx` (D-04), E2E novo, migration, rota, autorização, calculadoras.

## Não conferido

- **Nada foi visto em navegador nem no WhatsApp.** O texto que o aplicativo mostra ao abrir o link e a conferência de que "Olá" e "Não" aparecem certos na caixa de mensagem do WhatsApp (celular e web) ficam para a conferência do dono ou do `@qa` com navegador; vale tanto para a tela do envio quanto para o WhatsApp.
- Que o alerta com o botão apareça nos estados que o código prevê (só lido, `:871-897`; o botão só aparece com `errorMsg`).
- ~~O que `app/blog/[slug]/page.tsx:24` e `:50` fazem com a exceção~~: **conferido pelo `@po`** (ver D5): as duas chamadas descartam a mensagem (`catch {}`).
- Cobertura dos mutantes M1 a M14: prevista por leitura, **ainda não executada** (a story está em rascunho; nenhum código nem teste do repositório mudou). O protótipo do detector rodou fora do repositório (cópia do componente) e cobre só a base e a versão corrigida.
- `npm run lint`, `typecheck` e `test` completos **não foram executados** nesta etapa; só o subconjunto de cinco guardrails citado em "Testes existentes" (72 passam).
- Se o número de hoje é o oficial do suporte (não é pergunta desta story; só se mantém).

## Invariantes respeitados

1. Sem PII: o texto diz que **não** envia dado do paciente e continua dizendo; nenhum dado pessoal, clínico ou número de telefone entra na story, no teste ou em log. 2. Nenhuma mudança de tenancy, autorização, cliente de serviço, rota, cron ou `CRON_SECRET`. 3. Nenhuma migration nem manifesto. 4. Calculadoras e `ClinicalReviewNotice` fora do escopo. 5. Nada em produção; nada depende de credencial. 6. `git push` e PR ficam com o `@devops`.

## File List (prevista)

| Arquivo | Ação |
|---|---|
| `web/src/components/lab/LaudoUploader.tsx` | só a linha `:41`: `Ola`→`Olá`, `Nao`→`Não` |
| `web/tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts` | novo; AC1 a AC4, AC6 e AC7 |
| `docs/stories/LAB-FIX-015.texto-do-whatsapp-do-suporte-do-envio-de-laudo-com-acento.md` | esta story |
| `docs/plano-conclusao-2026-12.md` | só o orquestrador, ao concluir (sem linha B-77: D5 do `@po`) |

## Decisões abertas para o `@po` (propostas do `@sm`; decididas em "Decisões do @po")

| # | Pergunta | Proposta do `@sm` | Motivo |
|---|---|---|---|
| D1 | Como o teste alcança o texto: guardrail por AST (A) ou módulo novo testado por importação (B)? | **A** | Diff de uma linha em `src`, sem estrutura nova; cumpre a linha B-64 ("acentuar só ... sem mudar ... o `encodeURIComponent`"); B só se o `@po` valorizar executar o código real e aceitar um arquivo novo em `src/lib` |
| D2 | **Pergunta aberta com o dono** (herdada da `REL-FIX-021`, pergunta 2): só acentuar, ou revisar a redação (por exemplo trocar "Lab Evolution" pelo nome atual do produto)? | **Padrão até a resposta: só acento**, como diz a B-64. Se o dono quiser revisar, vira linha própria com o texto novo escrito por ele | O texto diz a coisa certa (falha, pedido de suporte, nada de dado do paciente); mudar palavra é decisão de produto, e o teste de igualdade do AC1 trocaria de texto sem mudar de forma |
| D3 | Ampliar `mensagens-de-erro-com-acento.test.ts` (lista fechada de 20 arquivos) com `LaudoUploader.tsx`? | **Não** | Aquele guardrail varre mensagens de erro e tem regra própria (palavras proibidas); este texto é um WhatsApp com guardrail específico; misturar mudaria o contrato de uma story já concluída |
| D4 | Os mutantes M1 a M14 são obrigatórios todos, ou o `@po` aceita os seis pedidos (M1, M2, M3 ou M4, M5, M8, M10) como mínimo? | **Todos os 14**, por serem baratos (uma linha cada) | O diff é de uma linha; o risco está na forma, e os 14 cobrem a forma |
| D5 | Registrar a linha **B-77** (`cron/keep-alive`, `service.ts`, `blog.ts`) no plano? | **Sim, baixa prioridade, só depois de ler o que o blog faz com a exceção**; o texto proposto está no "Levantamento" | Achado real, fora do escopo; sem linha ele se perde. Divergência de numeração: o plano termina em B-72 aqui |
| D6 | O número, hoje repetido em quatro arquivos, vira constante única? | **Não nesta story** (fora de escopo); o AC3 só obriga os quatro a concordarem | Tirar da B-64 uma refatoração; se o `@po` quiser, é linha própria |

## Validação do @po (Pax, 2026-12-07, worktree `wt-b64` em `f230391`, árvore `web/` igual a `07fd286`)

**Veredito: GO, 9/10.** Item pequeno (0,1 d); validação proporcional.

**Conferido por leitura e por execução (cópia por `git archive HEAD` na pasta de evidências do `@po`, fora do repositório):**

- `LaudoUploader.tsx:40-42`: `SUPPORT_HREF` é *template literal* `https://wa.me/<número>?text=${encodeURIComponent('...')}` com cauda vazia; `:41` é um literal de aspas simples só ASCII. **Único uso:** `:887` (`href={SUPPORT_HREF}`); `grep -rn SUPPORT_HREF web/src web/tests` acha só `:40` e `:887`. Rótulo "Falar com suporte" em `:893`.
- Texto de hoje, byte a byte: `Ola! Tive uma falha ao processar um laudo no Lab Evolution e preciso de suporte. Nao enviarei dados do paciente por aqui.`: 121 caracteres, 121 bytes, só ASCII. Corrigido (com `á` e `ã`): 121 caracteres, 123 bytes, NFC; codificado começa por `Ol%C3%A1!%20` e contém `N%C3%A3o`. Bate com a story.
- Nenhum teste prende o texto: `grep -rn "SUPPORT_HREF\|Tive uma falha\|Falar com suporte\|Nao enviarei\|Ola!" web/src web/tests` só acha o próprio componente.
- Botão flutuante: `WhatsAppFloat.tsx:22` usa `'Olá! Vim pelo site do Vet do Rim e gostaria de saber mais sobre os serviços.'`, com `const phone` em `:20` igual ao número de `LaudoUploader.tsx:40` (comparado por execução, sem escrever o número aqui).
- `guardrails-sem-import.test.ts`: só `node:*` e `typescript` em tempo de execução, e cabeçalho de quatro linhas obrigatório; verde hoje.
- Protótipo da alternativa A (AST com `typescript`, `proto.mjs` na pasta de evidências): reprova a base, aprova a versão corrigida e reprova os mutantes M1, M2, M3, M5, M8, M9 e M10.
- Story sem caractere invisível nem de controle (script em Python: nenhum `Cf`, `Zl`, `Zp`, `Zs` fora do espaço comum nem `Cc` fora de `\n`; texto em NFC; sem U+0301/U+0303), antes e depois desta edição. Nenhum número de telefone na story.

**Checklist de 10 pontos (`validate-next-story`):**

| # | Ponto | Resultado |
|---|---|---|
| 1 | Template completo (status, problema, ACs, tarefas, File List, Change Log) | OK |
| 2 | Arquivos e caminhos existem e estão certos | OK (conferidos os quatro arquivos de `web/src` e os guardrails citados) |
| 3 | UI/frontend | OK: só o texto do link muda; sem layout. Conferência no navegador e no WhatsApp fica como "Não conferido" |
| 4 | ACs testáveis e ligados à B-64 | OK: AC1 é a igualdade do texto decodificado que o plano pede; AC3 prende o número sem escrevê-lo |
| 5 | Testes e instruções de verificação | OK: TDD (vermelho na base), autoteste AC6, mutantes enxutos (D4) |
| 6 | Segurança e LGPD | OK: sem PII, sem número na story nem no teste, sem rota, autorização ou migration; o texto segue dizendo que não envia dado do paciente |
| 7 | Sequência das tarefas | OK: T1 a T7 em ordem TDD |
| 8 | CodeRabbit | N/A nesta etapa (sem código); conta como OK |
| 9 | Anti-alucinação | **Parcial (-1):** (a) a story dizia "escapes (`á` e `ã`)" e "`'Olá! ... Não ...'`" com a letra pronta, não com o escape; corrigido pelo `@po` para `á` e `ã`; (b) a lista de textos sem acento de `cron/keep-alive/route.ts` estava incompleta (cita `:55`, `:138`, `:184`; há também `:122`, `:131`, `:143`, `:171`, `:179`, `:189`, `:210`, `:218`, `:223`, `:238`, `:254`, `:262`, `:271`). Nada disso afeta a correção da B-64 |
| 10 | Pronta para o `@dev` | OK, depois dos ajustes do `@po` |

**Ajustes feitos pelo `@po` nesta validação:** escapes do AC1, do cabeçalho dos ACs e da tabela de riscos; AC3 compara o número só com `WhatsAppFloat.tsx` (D6); "1 deletado" virou "1 remoção" (AC5, T4); mutantes obrigatórios reduzidos a sete (D4, T5); proposta B-77 marcada como superada (D5); item do blog em "Não conferido" resolvido.

## Decisões do @po (2026-12-07)

| # | Decisão | Motivo |
|---|---|---|
| D1 | **A: guardrail de fonte por AST com `typescript`**; diff de uma linha no componente | É a regra mais simples que prova por igualdade o texto decodificado: lê a cabeça, o literal e a cauda reais do *template* e monta o link com o mesmo `encodeURIComponent`; o AC2 reprova qualquer forma que fuja disso (sem `encodeURIComponent`, sem `text=`, constante duplicada ou sem uso), então o teste não passa com texto errado (protótipo reprova a base e sete mutantes). Respeita `guardrails-sem-import.test.ts` (não importa `src/`). A alternativa B cria arquivo em `src/lib`, mexe no import do componente e foge de "acentuar só" |
| D2 | **Só acento** ("Olá" e "Não"), sem mudar palavra. A pergunta de redação segue com o dono (ver "Perguntas para o dono") e **não bloqueia** a story | É o que a B-64 manda; mudar redação é decisão de produto. Se o dono pedir outro texto, vira linha nova e o AC1 troca o texto esperado |
| D3 | **Não** ampliar `mensagens-de-erro-com-acento.test.ts` | Concordo com o `@sm`: aquele guardrail tem contrato próprio (lista fechada de 20 arquivos, palavras proibidas); este texto tem teste de igualdade próprio |
| D4 | **Obrigatórios: M1, M2, M3, M5, M8, M9 e M10.** Opcionais: M4, M6, M7, M11, M12, M13 e M14 | Os sete provam o texto (M1, M2, M5), o NFC (M3), o número (M8), o domínio (M9) e a codificação (M10). M4 repete M3 na outra palavra; M6 e M7 repetem a igualdade que M5 já prova; M11 a M14 testam a forma que o AC2 já exige por asserção direta. Catorze mutantes é desproporcional para 0,1 d |
| D5 | **Não vira linha do plano** (sem B-77). Registrado em "Pendências registradas" | Lido pelo `@po`: (1) `app/blog/[slug]/page.tsx:22-42` e `:46-52` chamam `getPostBySlug` dentro de `try { } catch { }` sem ler a mensagem: a tela mostra o título "Artigo não encontrado" ou a página 404 (`notFound()`); o "Post nao encontrado." nunca aparece. `blog.ts:35` e `:58` saem de `getAllPosts` (usado em `generateStaticParams`, `app/blog/page.tsx:32` e `app/sitemap.ts:25`); por leitura, só aparecem em erro de build ou do servidor (não executado). (2) `cron/keep-alive/route.ts`: os textos vão no JSON de resposta da rota, que exige `CRON_SECRET`; o chamador do GitHub (`.github/workflows/supabase-keep-alive.yml`) grava a resposta em arquivo temporário e o apaga sem imprimir, olhando só o código HTTP; o chamador da Vercel (`web/vercel.json`) não foi conferido além do caminho. (3) `lib/supabase/service.ts:21`: `throw new Error` no servidor; nos chamadores, `grep` por `.message` não achou repasse dessa mensagem para resposta (as respostas com `err.message` são só de `ApiCsrfError` e `ApiValidationError`), e `safeErrorSummary` registra só o `name`; não li cada `catch` inteiro. Nenhum desses textos chega à tela de usuário; uma linha de plano só para acentuar texto que ninguém lê não paga o custo |
| D6 | **Confirmado: fora desta story.** A constante única do número não entra; o AC3 compara o número do link só com o de `WhatsAppFloat.tsx` | Comparar também com `Footer.tsx` e `HeroSection.tsx` acoplaria este teste a componentes de marketing que não têm texto pronto; o diff do `@dev` (AC5) e o `@qa` conferem que `:40` não muda. Se o dono quiser um só lugar para o número, é linha própria |

## Pendências registradas

- **Textos sem acento fora da interface (D5, sem linha de plano):** `web/src/app/api/cron/keep-alive/route.ts` (`:55`, `:122`, `:131`, `:138`, `:143`, `:171`, `:179`, `:184`, `:189`, `:210`, `:218`, `:223`, `:238`, `:254`, `:262`, `:271`: "indisponivel", "configuracao", "invalida", "nao", "impossivel", "servicos"), `web/src/lib/supabase/service.ts:21` e `web/src/lib/blog.ts:35`, `:58`, `:80`, `:85`, `:88`. Nenhum chega à tela do usuário (ver D5). Se algum dia a resposta do cron passar a ser exibida a uma pessoa, ou se uma story futura já for mexer nesses arquivos, acentuar junto.
- **Número em quatro arquivos (D6):** `LaudoUploader.tsx`, `WhatsAppFloat.tsx`, `Footer.tsx`, `HeroSection.tsx`. Sem linha agora; depende do dono (pergunta 2).
- **Conferência no WhatsApp:** abrir o link do botão no celular e no WhatsApp Web e ver "Olá" e "Não" certos na caixa de mensagem; fica para o `@qa` com navegador ou para o dono.

## Perguntas para o dono

1. **O texto pronto do suporte.** Quando o envio de um laudo falha, o botão "Falar com suporte" abre o WhatsApp com esta mensagem já escrita: "Olá! Tive uma falha ao processar um laudo no Lab Evolution e preciso de suporte. Não enviarei dados do paciente por aqui." Nesta correção vamos só colocar os acentos que faltavam ("Olá" e "Não"). Você quer mudar alguma palavra? Por exemplo, o nome "Lab Evolution" ainda é o nome que você usa para essa parte da plataforma? Se quiser outro texto, basta escrevê-lo como deve aparecer; entra numa próxima correção. Enquanto não houver resposta, fica o texto de hoje, só com os acentos.
2. **O número do WhatsApp.** O mesmo número aparece escrito em quatro lugares do site (botão flutuante, rodapé, página inicial e aviso de falha do envio de laudo). Ele continua sendo o número do suporte? Se um dia mudar, você prefere que a gente deixe o número num lugar só, para trocar de uma vez? (Não bloqueia esta correção.)

## Texto proposto para o plano

O `@po` não edita o plano. Proposta ao orquestrador:

- **Linha B-64:** o texto está correto. Ao concluir, trocar a primeira célula pelo padrão das outras linhas concluídas e citar a story: "**Concluída em AAAA-MM-DD** (story `LAB-FIX-015` Done, GO 9/10 do `@po`; guardrail `web/tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts`)". Na coluna de critério, nenhuma frase precisa de correção; se quiser registrar o limite da D6: "número do link igual ao do botão flutuante (`WhatsAppFloat.tsx`)".
- **Linha B-77:** **não proposta** (D5): os textos sem acento de `cron/keep-alive`, `supabase/service.ts` e `blog.ts` não chegam à tela do usuário; ficam em "Pendências registradas" desta story.

## Dev Agent Record (`@dev` Dex, 2026-12-07, worktree `wt-b64`, branch `local/b64`)

**Commits (sobre `4bee403`):**

| Hash | Mensagem |
|---|---|
| `436faa5` | `test(lab): guardrail do texto do WhatsApp do suporte com acento [B-64]` |
| `e60712d` | `fix(lab): texto do WhatsApp do suporte com acento [B-64]` |
| (este) | `docs(story): LAB-FIX-015 implementada, aguardando gate do @qa [B-64]` |

**Contagem do `npm test` (raiz do worktree):** antes (em `4bee403`) 1618 testes, 1618 passam, 0 falham; depois 1623 testes, 1623 passam, 0 falham (+5, os cinco casos do arquivo novo: AC1, AC2, AC3, AC4 e o autoteste AC6). Nenhum teste existente editado, pulado ou afrouxado.

**Vermelho (T2), com `436faa5` e o componente de `07fd286`:** `node --experimental-strip-types --test tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts`: 5 testes, 3 passam, 2 falham. Falham **AC1** (`actual` "Ola! ... Nao enviarei ...", `expected` "Olá! ... Não enviarei ...") e **AC4** (o literal não tem U+00E1/U+00E3). AC2, AC3 e AC6 passam na base, como previsto em T2. `guardrails-sem-import.test.ts` verde com o arquivo novo (3 de 3).

**Verde (T4), com `e60712d`:** o mesmo comando: 5 de 5 passam. Linha `:41`: 121 caracteres de texto, 123 bytes de texto em UTF-8, NFC, só dois caracteres fora do ASCII (U+00E1 e U+00E3), mesma largura da linha antiga e só duas posições diferentes. `git diff --stat 07fd286 -- web/src`: 1 arquivo (`LaudoUploader.tsx`), 1 inserção e 1 remoção; `git diff 07fd286 -- supabase web/tests/e2e`: vazio (AC5).

**Mutantes (T5),** cada um aplicado sozinho em cópia `git archive HEAD` (fora do repositório, componente restaurado e conferido por `cmp` depois); "falhas" são os casos do teste novo que reprovaram:

| # | Mutante | Resultado | Casos que falharam |
|---|---|---|---|
| M1 | só "Olá" acentuado | morto | AC1, AC4 |
| M2 | só "Não" acentuado | morto | AC1, AC4 |
| M3 | "Olá" em NFD (a + U+0301) | morto | AC1, AC4 |
| M5 | ponto final removido | morto | AC1, AC4 (o AC4 também exige lista de problemas vazia) |
| M8 | último dígito do número trocado em `:40` | morto | AC3 |
| M9 | domínio `api.whatsapp.com` | morto | AC1, AC2, AC3, AC4 |
| M10 | `encodeURIComponent` removido (texto cru no trecho `${...}`) | morto | AC1, AC2, AC3, AC4 |
| M4 (opcional) | "Não" em NFD (a + U+0303) | morto | AC1, AC4 |
| M11 (opcional) | `text=` trocado por `message=` | morto | AC1, AC2, AC3, AC4 |
| M12 (opcional) | `href={SUPPORT_HREF}` trocado por `href="#"` | morto | AC2, AC4 |
| M13 (opcional) | segunda declaração `SUPPORT_HREF` (aninhada numa função) | morto | AC1, AC2, AC3, AC4 |

Os sete obrigatórios (D4) e quatro opcionais morreram; nenhum reforço foi necessário. M6, M7 e M14 não foram rodados (opcionais). Nenhum log de teste ou mutante contém o número (conferido por `grep` nos logs da pasta de evidências).

**Gate local (T6), da raiz do worktree, em `e60712d`:** `npm run lint` verde (sem aviso); `npm run typecheck` verde; `npm test` verde, 1623/1623, cobertura `src/lib/**` 94,35% linhas, 94,00% branches, 94,32% funções (pisos 93/92/92) e `src/app/api/**` 93,92% linhas, 91,67% branches, 95,12% funções (pisos 91/84/94), "**Piso de cobertura: OK.**" (o `npm test` chama `scripts/check-coverage-floor.mjs`, o mesmo de `npm run check:coverage`; números iguais aos de antes, o guardrail não conta para a cobertura); `npm run check:migrations`: "Migration integrity PASS: 45 active file(s)".

**Decisões e desvios:**

- O guardrail tem um detector único (`lerSuporte`) usado no arquivo real e nas amostras do autoteste AC6 (amostra sem acento reprovada por AC1 e AC4; amostra com "Olá" em NFD reprovada por AC1 e AC4; amostra com acento aprovada). As amostras usam o número fictício `0`, que não é telefone.
- As asserções que envolvem o número (AC3 e o formato de `phone` em `WhatsAppFloat.tsx`) são booleanas de propósito: a falha não imprime o número no log (AC9). Por isso a mensagem de falha do AC3 diz o que fazer, mas não mostra os dois valores.
- Desvio de processo, corrigido antes do vermelho registrado: a ferramenta de escrita de arquivos converteu os escapes `\u` do teste em caracteres literais (inclusive U+0301 e U+0303 soltos). Detectado pela varredura de caracteres invisíveis; os escapes foram regravados por script e o commit de teste foi refeito localmente (`--amend`, nunca enviado). O arquivo final é NFC, sem caractere de controle, invisível ou combinante literal; o texto esperado usa os escapes de U+00E1 e U+00E3, como pede o AC1.
- Nenhum outro arquivo de `web/src` mudou; nenhum teste existente foi editado; `.github/`, migrations, plano, gates e `.aiox-core/` intocados.

**Não conferido:**

- Nada foi visto em navegador nem no WhatsApp (celular ou web): nem o alerta com o botão "Falar com suporte", nem "Olá" e "Não" na caixa de mensagem.
- Os estados em que o alerta aparece (só lidos, `:871-897`).
- Mutantes M6, M7 e M14 (opcionais pela D4).
- CodeRabbit não rodou (a CLI do projeto roda em WSL, indisponível neste ambiente).
- Se o número de hoje é o oficial do suporte (fora do escopo; só se mantém).

## File List

| Arquivo | Ação |
|---|---|
| `web/src/components/lab/LaudoUploader.tsx` | modificado: só a linha `:41`, `Ola`→`Olá` e `Nao`→`Não` (U+00E1 e U+00E3) |
| `web/tests/unit/guardrails/suporte-whatsapp-com-acento.test.ts` | novo: guardrail por AST, AC1 a AC4, AC6 e AC7 |
| `docs/stories/LAB-FIX-015.texto-do-whatsapp-do-suporte-do-envio-de-laudo-com-acento.md` | esta story: status, tarefas, Dev Agent Record, File List, Change Log |

## Change Log

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 2026-12-07 | 0.1 | Rascunho: levantamento do texto e do link (`LaudoUploader.tsx:40-42`, uso em `:887`), comparação com o botão flutuante, varredura de textos sem acento em `web/src` (um achado de plano, proposta B-77), testes existentes (nenhum prende o texto), alternativas de teste (recomendada: guardrail por AST), 9 ACs, 14 mutantes, tarefas em ordem TDD e decisões D1 a D6 para o `@po` | `@sm` (River) |
| 2026-12-07 | 0.2 | Validação do `@po`: GO 9/10, status Draft para Ready. Decisões D1 (guardrail por AST), D2 (só acento; pergunta ao dono sem bloquear), D3 (não ampliar o guardrail de mensagens), D4 (sete mutantes obrigatórios), D5 (sem linha B-77; pendência registrada, destino dos textos lido), D6 (número fora; AC3 compara só com `WhatsAppFloat.tsx`). Escapes `\u00e1`/`\u00e3` corrigidos no texto, "1 remoção" no AC5 e T4 | `@po` (Pax) |
| 2026-12-07 | 0.3 | Implementação do `@dev`: guardrail `suporte-whatsapp-com-acento.test.ts` (vermelho na base: AC1 e AC4), linha `:41` acentuada (verde), 7 mutantes obrigatórios e 4 opcionais mortos, gate local verde (1623/1623, piso de cobertura OK, migrations PASS). Status Ready for Review | `@dev` (Dex) |
| 2026-12-07 | 1.0 | PR #92 mesclado (`246646c`); CI do PR: run `47867330712` (`pull_request`, cabeça `916abce`, tentativa 1): 11 jobs success e 1 skipped; nenhuma repetição de teste; "Quality Gates" com 1654 testes, `src/lib/**` 94.62%, 94.07% e 94.62% contra o piso 93/92/92 e `src/app/api/**` 93.92%, 91.65% e 95.12% contra 91/84/94, "Piso de cobertura: OK."; "E2E Public" 188 passed e 4 skipped; "E2E Smoke" 3 passed nos três navegadores. CI do `main`, run `47868861889` (`push`, `246646c`, tentativa 1): 11 jobs success e 1 skipped, 1 repetição em teste que o PR não tocou (Firefox, teste das duas abas, estouro de 60 s na primeira tentativa e aprovado na segunda; oitava ocorrência, linha B-26 do plano) e nenhuma em teste tocado, 1654 testes, "Piso de cobertura: OK."; Vercel no commit: *Deployment has completed*. Plano atualizado (B-64 Concluída; linha B-77 nova). Os hashes citados acima são anteriores ao rebase e ficam como histórico; valem os do gate e do PR. Status: Done | orquestrador (@devops) |

## QA Results

**Gate do `@qa` (Quinn), 2026-12-07: PASS.** Arquivo: `docs/qa/gates/LAB-FIX-015-texto-do-whatsapp-do-suporte-do-envio-de-laudo-com-acento.yml`. Base `4bee403`, cabeça revisada `9b452a4`, worktree `wt-b64`, branch `local/b64`. Tudo refeito em cópia `git archive HEAD` fora do repositório, com scripts próprios; o worktree nunca recebeu mutação.

- **Escopo:** `git diff 4bee403..HEAD` só com a story, `LaudoUploader.tsx` e o guardrail novo; em `web/src`, um hunk `@@ -41 +41 @@`, 1 remoção e 1 inserção, mesma largura, só duas posições diferentes: `a` por U+00E1 e `a` por U+00E3, compostos, linha em NFC. Nenhum teste existente editado; `guardrails-sem-import` 3/3.
- **Link, por execução (AST próprio do `@qa`):** texto decodificado igual, por igualdade, a "Olá! Tive uma falha ao processar um laudo no Lab Evolution e preciso de suporte. Não enviarei dados do paciente por aqui."; `https:`, `wa.me`, número igual ao da base e ao de `WhatsAppFloat.tsx`; único parâmetro `text`; `%C3%A1` e `%C3%A3` presentes, `a%CC%81` e `a%CC%83` ausentes.
- **PII:** o número lido do código não aparece no teste, nesta story, nos commits, nas saídas nem no gate; provocando a falha do AC3 em cópia, a mensagem não imprime o número (asserções booleanas).
- **Vermelho/verde:** com o componente de `07fd286`, AC1 e AC4 falham (3 de 5 casos passam); na cabeça, 5 de 5.
- **Mutantes:** 26 em cópia. Os 7 obrigatórios (M1, M2, M3, M5, M8, M9, M10) morrem. Dos 19 próprios, 13 morrem (combinante nas duas palavras e só no "Não", "olá" minúsculo, espaço duplo, ponto trocado por exclamação, `encodeURI`, segunda constante sombreando, `href` com outro valor, teste lendo outro arquivo ou arquivo inexistente, U+00A0, U+200B, cauda não vazia); vivos: número trocado nos dois arquivos (limite declarado no AC3 e na D6), 2 controles equivalentes e 3 por lacuna (`let` reatribuída, sombra por desestruturação no corpo e por parâmetro do componente): **TEST-LF15-01 (low)**, proposta de linha B-77.
- **Caracteres:** componente, teste e story sem caractere invisível, de controle ou combinante literal; NFC, sem BOM nem CR.
- **Gate local (raiz do worktree):** `npm run lint` 0 sem aviso; `npm run typecheck` 0; `npm test` 1623/1623, `src/lib/**` 94,35% linhas e `src/app/api/**` 93,92% linhas, "Piso de cobertura: OK."; `npm run check:migrations` PASS (45 arquivos).
- **Condições:** COND-LF15-01 (CI do PR verde na cabeça mesclada, bloqueante); COND-LF15-02 (conferência em navegador e no WhatsApp com o dono, não bloqueante).
- **Não executado:** nada visto em navegador nem no WhatsApp; CI do PR; `npm test` na base; `check:predeploy`; CodeRabbit (WSL indisponível).
- **Pergunta ao dono que segue aberta:** só acento (padrão vigente) ou revisar a redação.

[AUTO-DECISION] Status mantido em Ready for Review (o `@qa` só edita esta seção; o Done é do orquestrador depois do merge).
