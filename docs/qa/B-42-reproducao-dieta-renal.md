# B-42: reprodução da corrida de tempo da Dieta Renal

- **Item do plano:** B-42 (`docs/plano-conclusao-2026-12.md`, linha 102 em `39f2df0`).
- **Agente:** `@qa` (Quinn), 2026-12-15.
- **Base:** `39f2df0` (`main`), worktree `local/b42`.
- **Conclusão:** **CONFIRMADO**, por execução em dois meios (React simulado do repositório e navegador real com React real). Defeito **latente**: em `39f2df0` o componente não está montado em nenhuma página.
- **Escopo:** só reprodução. Nada em `web/src` foi alterado. Nenhum teste permanente foi criado (decisão do dono de 2026-12-15: se confirmar, vira requisito da `HOMOL-003`, C-06).

## Problema, em linguagem simples

Na calculadora de dieta renal (hoje desligada para revisão clínica), quem clica em "Calcular" espera meio segundo pelo resultado. Durante esse meio segundo, os campos continuam editáveis. Se a pessoa muda um campo nesse intervalo (por exemplo, o escore corporal) ou limpa o formulário, o resultado que aparece depois é o dos valores **antigos**, mas aparece embaixo do formulário **já alterado**. O quadro de resumo, por sua vez, mostra os valores **novos**. Na tela, a quantidade calculada e os dados que estão escritos acima dela não batem.

## 1. Confirmação por leitura (linhas de hoje)

Arquivo: `web/src/components/ferramentas/DietaRenalCalculator.tsx` em `39f2df0`. Os números de linha citados na B-42 **continuam os mesmos**:

| O que a B-42 cita | Linha hoje | Conteúdo |
|---|---|---|
| espera de 500 ms | 233 | `await new Promise((r) => setTimeout(r, 500))` em `handleCalcular` (declarado na 228) |
| leitura dos valores | 235 a 238 | lê `form` do fechamento do render do envio (valores do momento do envio) |
| grava o resultado (todas as marcas) | 242 | `setResultados(res)` |
| grava o resultado (uma marca) | 245 | `setResultados([res])` |
| só o botão fica desabilitado | 365 | `disabled={calculando}` no botão de envio |
| limpar esvazia o resultado | 254 | `setResultados(null)` em `handleReset` |
| edições esvaziam o resultado | 278, 303, 317, 337, 352 | `setResultados(null)` em espécie, peso, ECC, marca e refeições |

Achados de leitura adicionais (conferidos na execução abaixo):

- O painel de resumo (linhas 398 a 418) e o aviso de peso ideal (linhas 258 a 263 e 421 a 429) são calculados a partir do `form` **atual**, enquanto os cartões (linhas 432 a 446) mostram `resultados`, calculados com o `form` **do envio**. É isso que deixa o descompasso visível.
- Nada cancela a espera: não há `AbortController`, contador de geração, `useRef` nem comparação do formulário antes do `setResultados`.
- O botão "Recalcular" (limpar, linha 380) só existe quando há resultado na tela. No **primeiro** envio ele não aparece durante a espera; num **reenvio** com resultado já exibido, ele aparece e pode ser clicado dentro dos 500 ms.

## 2. O componente está montado em alguma página?

**Não, em `39f2df0`.** Conferido:

- `web/src/app/ferramentas/dieta-renal/page.tsx` não importa o componente: renderiza só `ClinicalReviewNotice` (linha 49) com `robots: { index: false, follow: true }` (linha 22).
- `grep -rn DietaRenalCalculator web/src web/tests` só encontra o próprio arquivo do componente e três guardrails (`referencias-clinicas.test.ts:49` proíbe o nome na página; `iris-e-funil.test.ts:43` e `:56` registram a espera artificial como exceção; `field-e-graficos.test.ts:36`).
- `web/tests/e2e/tools-functional.spec.ts:104` a `:109` confere que a página mostra a contenção e que o botão "Calcular quantidade diária" **não** existe.

Consequência: nenhum usuário alcança o defeito hoje. Ele passa a valer no dia em que a `HOMOL-003` reativar a calculadora.

## 3. Reprodução por execução

### Entradas usadas

Somente entradas que já existem em `web/tests/unit/support/characterization/dieta.cases.ts` (`CASOS_CALCULAR_DIETA_MULTIMARCA`, a partir da linha 3846): cão 12,3 kg ECC 5; cão 12,3 kg ECC 7; gato 4,1 kg ECC 5. Marca "Comparar todas", 2 refeições (padrão do formulário). **Nenhum valor clínico foi avaliado**: os números abaixo servem só para identificar **de qual entrada** veio o resultado exibido, comparando com o controle sem corrida.

### Ambiente

- Cópia `git archive 39f2df0` em pasta fora da árvore (`/tmp/claude-0/s/944647417887/scratchpad/qa-b42/`), com link para o `node_modules` do checkout principal só na cópia.
- Node v22.23.5, React 19.2.4, Next.js 16.4.5, Playwright 1.61.1, Google Chrome for Testing 158.0.8127.88 (headless).

### Meio A: React simulado do repositório (`node:test`)

Por que: é o padrão do repositório para comportamento de componente (`web/tests/unit/support/componente/`, LAB-FIX-016), executa o fonte **real** do `.tsx` e o motor real de `src/lib/dieta-renal-calculator.ts`, sem DOM. Limite: o React é simulado; por isso houve também o meio B.

Ajustes **só na cópia**: (1) o stub `support/componente/stubs/lucide-react.mjs` tem lista fechada de ícones e não exporta os nove ícones do componente (`UtensilsCrossed`, `ChevronDown`, `ArrowRight`, `AlertTriangle`, `Info`, `Layers`, `CheckCircle2`, `RefreshCw`, `ExternalLink`); foram acrescentados na cópia; (2) uma sonda `tests/unit/b42-sonda.test.ts` que monta o componente, chama os `onChange` e o `onSubmit` da árvore do último render, espera com `setTimeout` real e lê os `ResultadoCard` e o painel `aria-live`.

Comando (na cópia, pasta `web/`):

```bash
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test --test-reporter=spec tests/unit/b42-sonda.test.ts
```

Saída relevante (6 de 6 casos passaram; as asserções afirmam o defeito):

```text
[B42] controle t>500: form={"especie":"cao","pesoKg":"12.3","ecc":5,...} cards=[{"marca":"royal-canin","gramsPerDay":164,...},{"marca":"hills","gramsPerDay":170,...},{"marca":"premier","gramsPerDay":159,...},{"marca":"vetlife","gramsPerDay":166,...}]
[B42] ecc t~100 (após alterar): form={...,"ecc":7,...} resumo=null cards=[]
[B42] ecc t>500: form={...,"ecc":7,...} resumo="EspécieCãoPeso atual12.30 kgPeso ideal usado10.3 kgECC7 — Sobrepeso..." cards=[...164...170...159...166...]
[B42] cards==ANTIGO(ecc5): true; cards==NOVO(ecc7): false; ANTIGO!=NOVO: true
[B42] especie t>500: form={"especie":"gato","pesoKg":"4.1","ecc":5,...} resumo="EspécieGatoPeso atual4.10 kgECC5 — Ideal" cards=[...164...170...159...166...]
[B42] limpar: Recalcular visível antes do 2º envio=false; durante a espera=false
[B42] limpar2: Recalcular visível durante a espera do reenvio=true
[B42] limpar2 t>500: form={"especie":"","pesoKg":"","ecc":"","marca":"todas","refeicoes":"2"} resumo="EspécieGatoPeso atualNaN kgECC — " cards=[...164...170...159...166...]
[B42] peso-vazio t>500: form={"especie":"cao","pesoKg":"","ecc":5,...} resumo="EspécieCãoPeso atualNaN kgECC5 — Ideal" cards=[...164...170...159...166...]
ℹ tests 6  ℹ pass 6  ℹ fail 0
```

### Meio B: navegador real (Chromium com React real, `next dev`)

Por que: confirma que o comportamento não é artefato do React simulado (fechamento do `form`, lote de `setState`, eventos reais). Como o componente não está montado, a cópia recebeu uma página de sonda `src/app/b42-sonda/page.tsx` que só renderiza `<DietaRenalCalculator />` (**só na cópia**; a página contida do repositório não foi tocada).

Servidor (na cópia, pasta `web/`; Turbopack recusou o `node_modules` por link fora da raiz, por isso `--webpack`; variáveis do Supabase sintéticas, sem serviço real):

```bash
NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3342 \
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:59999 NEXT_PUBLIC_SUPABASE_ANON_KEY=sintetica-b42 \
npx next dev --webpack --hostname 127.0.0.1 --port 3342
```

Sonda (`node b42-browser.mjs`, na cópia), roteiro:

1. Controle: preencher cão, 12.3, ECC 5; clicar "Calcular quantidade diária"; esperar 900 ms; ler os quatro "g/dia".
2. Referência: igual, mas com ECC 7 antes do envio.
3. Corrida: preencher com ECC 5; clicar "Calcular"; abrir o seletor de ECC e escolher ECC 7 (dentro dos 500 ms); esperar 900 ms; ler.
4. Limpar: preencher com ECC 5, calcular e esperar o resultado; clicar "Calcular" de novo e, dentro dos 500 ms, clicar "Recalcular" (limpar); esperar 900 ms; ler.

Saída, execução 1:

```text
[B42-browser] controle (ECC 5, sem mexer): {"form":{"especie":"cao","peso":"12.3","ecc":"ECC 5 — Ideal"},"resumo":"EspécieCãoPeso atual12.30 kgECC5 — Ideal","gramasPorDia":["164","170","159","166"]}
[B42-browser] referência (ECC 7, sem mexer): ["143","148","139","144"]
[B42-browser] corrida ECC 5->7: alteração a 217 ms do clique; durante={"form":{"especie":"cao","peso":"12.3","ecc":"ECC 7 — Sobrepeso"},"resumo":null,"gramasPorDia":[]}
[B42-browser] corrida ECC 5->7 depois de 900 ms: {"form":{"especie":"cao","peso":"12.3","ecc":"ECC 7 — Sobrepeso"},"resumo":"EspécieCãoPeso atual12.30 kgPeso ideal usado10.3 kgECC7 — SobrepesoO ECC indicou sobrepeso. A quantidade foi calculada com base no peso ideal estimado (10.3 kg) para evitar superalimentação calórica.","gramasPorDia":["164","170","159","166"]}
[B42-browser] gramas == controle ECC 5: true; == referência ECC 7: false
[B42-browser] limpar: clique em Recalcular a 167 ms do reenvio; durante={"form":{"especie":"","peso":"","ecc":"Selecione o ECC (1–9)…"},"resumo":null,"gramasPorDia":[]}
[B42-browser] limpar depois de 900 ms: {"form":{"especie":"","peso":"","ecc":"Selecione o ECC (1–9)…"},"resumo":"EspécieGatoPeso atualNaN kgECC — ","gramasPorDia":["164","170","159","166"]}
[B42-browser] erros de página: 0
```

Execução 2 (mesmo roteiro): alteração a 182 ms, `gramas == controle ECC 5: true; == referência ECC 7: false`; limpar a 163 ms, resultado `["164","170","159","166"]` sobre o formulário vazio; 0 erros de página.

## 4. O que foi observado

1. **Controle:** sem alterar nada, o resultado aparece normalmente depois da espera e corresponde aos valores enviados.
2. **Alterar um campo dentro dos 500 ms:** o resultado some na hora da alteração (as edições chamam `setResultados(null)`), mas **reaparece** quando a espera termina, com os números do envio (iguais ao controle ECC 5, diferentes da referência ECC 7), sob o formulário em ECC 7. O painel de resumo mostra ECC 7 e diz que a quantidade foi calculada com o peso ideal estimado; os cartões não foram. Reproduzido para ECC (A e B), espécie e peso juntos (A) e peso apagado (A).
3. **Limpar dentro dos 500 ms:** no reenvio com resultado na tela, "Recalcular" limpa o formulário e o resultado, e o resultado antigo **reaparece** sobre o formulário vazio, com resumo "Espécie Gato" (o resumo cai no ramo "Gato" quando a espécie está vazia) e "Peso atual NaN kg" (A e B). No primeiro envio não há botão "Recalcular" durante a espera (A).
4. O resultado reaparecido permanece até a próxima edição; nenhuma mensagem de erro no navegador.

## 5. Não conferido

- Build de produção (`next build` / `next start`); só `next dev` com webpack.
- Firefox, WebKit, celular e tablet; só Chromium headless no desktop.
- Alteração de **marca** e de **refeições** dentro da espera (mesmo padrão de código, linhas 337 e 352; não executado).
- Intervalos na borda (perto de 0 ms ou de 500 ms); só cerca de 100 ms (A) e 160 a 220 ms (B).
- Navegar para fora da página durante a espera (desmonte).
- O anúncio do leitor de tela pela região `aria-live="polite"` quando o resultado antigo reaparece.
- **Correção clínica** de qualquer número: não avaliada, fora do escopo.

## 6. Requisito proposto para a `HOMOL-003` (C-06)

Texto proposto (comportamento de interface; não prescreve valor clínico):

> **Requisito B-42 (corrida de tempo do cálculo).** Ao ser reativada, a calculadora de dieta renal só pode exibir um resultado que corresponda exatamente aos valores que estão no formulário no momento em que o resultado aparece. Qualquer alteração de campo ou limpeza do formulário feita depois do envio e antes de o resultado aparecer descarta o cálculo pendente: nenhum resultado aparece até um novo envio (alternativa equivalente, por decisão de UX: impedir a edição e a limpeza enquanto o cálculo está pendente, de forma visível e acessível). O painel de resumo e os cartões de resultado vêm do mesmo conjunto de valores. Critério de aceite: teste automatizado com o componente real que (a) envia, altera um campo dentro do intervalo de espera e afirma que nenhum resultado aparece; (b) reenvia com resultado na tela, limpa dentro do intervalo e afirma que nenhum resultado aparece; (c) controle sem alteração exibe o resultado; (a) e (b) falham no código de `39f2df0` e passam depois da correção. Se a espera artificial de 500 ms for removida, o guardrail `web/tests/unit/guardrails/iris-e-funil.test.ts` (`ARTIFICIAL_DELAY_EXCEPTIONS`, linhas 43 e 56) é editado com a decisão registrada, não apagado. O stub `web/tests/unit/support/componente/stubs/lucide-react.mjs` precisa ganhar os nove ícones do componente para o teste rodar no React simulado.

## 7. Texto proposto para o plano

Linha B-42 (substitui a de hoje; 6 colunas, 7 barras):

```text
| B-42 | **Reproduzido e CONFIRMADO em 2026-12-15 pelo `@qa`** ([relatório](qa/B-42-reproducao-dieta-renal.md)), em `39f2df0`, com React simulado (`node:test`) e com Chromium real (`next dev`), sempre em cópia fora da árvore: com a Dieta Renal (calculadora **contida**: `ClinicalReviewNotice` e `noindex`, `web/src/app/ferramentas/dieta-renal/page.tsx:22` e `:49`), alterar um campo ou limpar o formulário dentro da espera de 500 ms (`DietaRenalCalculator.tsx:233`; gravação em `:242` e `:245`; só o botão desabilita, `:365`; as edições e a limpeza esvaziam o resultado sem cancelar a espera, `:254`, `:278`, `:303`, `:317`, `:337`, `:352`) faz reaparecer o resultado dos valores enviados sob o formulário já alterado, com o painel de resumo mostrando os valores novos; controle sem alteração normal. Defeito **latente**: o componente não está montado em nenhuma página em `39f2df0`. **Decisão do dono em 2026-12-15:** vira requisito da `HOMOL-003` (C-06), sem story própria agora; **não mexer no componente contido** fora da `HOMOL-003` | `@po` leva o requisito para a `HOMOL-003` (C-06) | — | 0,25 d (reprodução, feita); correção dentro da C-06 | Reprodução registrada com comando e resultado (feito); requisito escrito na C-06, com teste que falha antes e passa depois; contenção da Dieta Renal (`ClinicalReviewNotice`, `noindex`, fora do sitemap) inalterada |
```

Frase a acrescentar na linha C-06, coluna "Pronto quando" (depois de "idem"):

```text
; inclui o requisito B-42 (corrida de tempo do cálculo: alteração ou limpeza durante a espera descarta o resultado pendente; teste que falha em `39f2df0` e passa depois; [relatório](qa/B-42-reproducao-dieta-renal.md))
```

## 8. Rastro do que foi feito

- Na árvore: só este arquivo.
- Fora da árvore (descartável): cópia `git archive` com a sonda `node:test`, o stub de ícones ampliado, a página de sonda e o roteiro Playwright; o servidor `next dev` foi encerrado ao fim.
- Nenhum arquivo de `web/src`, de testes, do plano, do STATUS, de `.aiox-core/` ou de `.claude/` foi alterado.
