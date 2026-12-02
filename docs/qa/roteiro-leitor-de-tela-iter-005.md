# Roteiro de leitor de tela — ITER-005 (AC29)

**Para quem:** o dono ou um QA humano, com leitor de tela real.
**Escrito por:** @qa (Quinn), 2026-12-02, Onda 4 da story `docs/stories/ITER-005.acessibilidade-e-ux.md`.
**Situação:** **não executado.** O agente não consegue ouvir um leitor de tela neste ambiente. Esta execução **fica fora do Done** da ITER-005 (AC29), e o QA gate registra "não verificado" para o que só ela cobre: o anúncio real, a ordem de leitura e a voz. O resultado vai para `docs/STATUS.md`.

Os nomes, papéis e estados abaixo vêm do `ariaSnapshot` do Playwright, medido no build de produção em 2026-12-02. É isso que o leitor deve anunciar. Cada leitor tem sua verbosidade e pode resumir ou reordenar o texto ("botão, pressionado" ou "botão de alternância, ativado"). Conta como falha o que **falta** ou está **errado**: nome, papel, estado, mensagem de erro ou anúncio. Diferença de palavras não é falha.

## Combinações (no mínimo uma; as duas, se possível)

| Leitor | Navegador | Sistema |
|---|---|---|
| NVDA 2025.x ou mais novo | Firefox ou Chrome atual | Windows 10/11 |
| VoiceOver | Safari atual | macOS (ou iOS para o menu móvel) |

## Preparação

1. Use o site de **teste ou staging**, nunca uma conta real com dados de paciente. Na área logada (fluxos D e E), entre só com um usuário de teste.
2. Use dados **fictícios**, como estes: paciente "Paciente Teste", gato, creatinina 3,2, SDMA 30, UPC 0,7, PA 165.
3. Faça a navegação com o teclado (Tab, Shift+Tab, Enter, Espaço, setas) e com os comandos do leitor: no NVDA, H para títulos, D para regiões e F para campos de formulário; no VoiceOver, o rotor.
4. Antes de cada fluxo, recarregue a página. Recuse o banner de cookies se ele aparecer.

## Fluxo A — Estadiamento IRIS (`/ferramentas/estadiamento-iris`)

| # | Ação | O que deve ser anunciado |
|---|---|---|
| A1 | Abrir a página; Tab | "Pular para o conteúdo principal", link |
| A2 | Tab até o formulário | Grupo "Espécie": botão "Cão", **pressionado**; depois botão "Gato", não pressionado |
| A3 | Espaço em "Gato" | "Gato", **pressionado**. "Cão" deixa de estar pressionado (confira voltando com Shift+Tab) |
| A4 | Tab | Grupo "Linguagem": "Tutor" pressionado, depois "Veterinário" |
| A5 | Tab até a creatinina | Campo "Creatinina sérica (mg/dL) (obrigatório)", com a dica "Normal: < 1,4" como descrição |
| A6 | Sem digitar nada, Tab até "Classificar faixa de estadiamento IRIS" e Enter | O foco volta para a creatinina. O leitor anuncia o campo como **inválido** e lê o erro "Insira a creatinina sérica para calcular o estadiamento" |
| A7 | Digitar 3,2 / 30 / 0,7 / 165 nos quatro campos; Enter no botão | **Sem mover o foco**, a região de status anuncia (polite): "Estágio 3 — Azotemia Moderada, via ambos. Proteinúria: Proteinúrico. PA: Hipertenso. O resultado precisa ser confirmado pelo médico-veterinário." |
| A8 | Navegar por títulos (H) até "Estágio 3" | Título nível 2 "Estágio 3". Logo abaixo, "Aviso:" seguido do texto do aviso |
| A9 | Seguir lendo os cartões de estágio | O cartão do estágio 3 é lido como **atual** ("Estágio atual"; `aria-current`) |
| A10 | Mudar a SDMA para 40 | O resultado some. A região de status não repete o resultado antigo |

## Fluxo B — Formulário com erro (`/ferramentas/controle-de-peso`)

| # | Ação | O que deve ser anunciado |
|---|---|---|
| B1 | "Registrar primeiro peso" (ou "Registrar Peso"); depois "Salvar Registro" sem preencher | O foco vai para "Nome do paciente (obrigatório)", anunciado como **inválido**, com o erro "Informe o nome do paciente" e a dica "Usado com a espécie para separar o histórico de cada paciente" |
| B2 | Navegar até o resumo | Alerta "Corrija 4 campos:", seguido de uma lista de 4 links: "Informe o nome do paciente", "Selecione a espécie", "Peso inválido (0,1–200 kg)", "Selecione o ECC" |
| B3 | Enter no link "Selecione a espécie" | O foco vai para o combobox "Espécie (obrigatório)", inválido, com o erro "Selecione a espécie" |
| B4 | Tab até o ECC | Botão "Escore de Condição Corporal (ECC) (obrigatório) Selecione o ECC (1–9)…", com o erro "Selecione o ECC" |
| B5 | Corrigir o nome e enviar de novo | O foco vai para o **próximo** campo inválido, não para o nome |

## Fluxo C — Tabela evolutiva e gráficos (`/ferramentas/planilha-laboratorial`)

Crie pela interface o paciente "Paciente Teste" e dois exames com o parâmetro "Creatinina" (mg/dL, ref. 0,5 a 1,4): 2026-01-10 com valor 1,2 e 2026-02-10 com valor 1,6.

| # | Ação | O que deve ser anunciado |
|---|---|---|
| C1 | Aba "Laboratorial"; navegar até a tabela (T no NVDA) | Tabela "Valores laboratoriais do paciente por parâmetro e data de exame", com colunas "Parâmetro", "Unidade", "2026-01-10", "2026-02-10" |
| C2 | Na linha da creatinina, andar pelas células (Ctrl+Alt+setas no NVDA; VO+setas no VoiceOver) | Cada valor é lido com o **cabeçalho da linha** ("Creatinina") e o **da coluna** (a data). Exemplos: "1,2, dentro do intervalo de referência informado" e "1,6, fora do intervalo de referência" |
| C3 | Tab até o contêiner que rola na horizontal | O foco cai num contêiner rolável. **Achado conhecido:** o `aria-label` "Planilha evolutiva; deslize horizontalmente…" está num `div` sem papel, então o leitor provavelmente **não** anuncia esse nome. Anote o que for anunciado |
| C4 | Aba "Gráficos" (setas no grupo de abas; Enter) | Aba "Gráficos" selecionada. Grupo "Parâmetros" com o botão "Creatinina", **pressionado** |
| C5 | Tab até o gráfico | Figura com nome contendo "Creatinina" e a descrição "2 valores entre 2026-01-10 e 2026-02-10. Linhas de referência: mínimo 0,5, máximo 1,4." Anote como o leitor trata o `role="application"` que o recharts põe no gráfico: entra em modo de foco? as setas fazem o quê? |
| C6 | Tab até "Ver dados do gráfico"; Enter | Botão ou resumo **expandido**. Depois, a tabela "Creatinina: valores por data", com as linhas "2026-01-10 1,2" e "2026-02-10 1,6" |

## Fluxo D — Diálogo de confirmação (área logada, `/lab/pacientes/<id>/laudos`; só em teste ou staging)

| # | Ação | O que deve ser anunciado |
|---|---|---|
| D1 | Enviar um PDF de teste e salvar no histórico; ativar "Trocar" | Diálogo de alerta "Trocar o arquivo enviado?", com a descrição "Este PDF já foi enviado. Ao trocar o arquivo, a reserva pendente será descartada e o PDF removido. Deseja continuar?" O foco fica em "Cancelar" |
| D2 | Tab e Shift+Tab várias vezes | O foco alterna só entre "Cancelar" e "Trocar arquivo" e não sai do diálogo. Com o cursor virtual (NVDA) ou o VO, também não deve ser possível ler o conteúdo de trás |
| D3 | Escape | O diálogo fecha, o foco volta para o botão "Trocar" e nada é descartado |

## Fluxo E — Toast de erro (área logada, `/lab/tutores/novo`)

| # | Ação | O que deve ser anunciado |
|---|---|---|
| E1 | "Salvar tutor" sem preencher | A região de alerta anuncia imediatamente (assertive) o título e a mensagem do aviso ("Campos obrigatórios. …"), uma vez só |
| E2 | Enviar de novo | O aviso é anunciado de novo. Na tela aparece um único cartão com "×2" |
| E3 | Esperar mais de 10 s | O aviso continua lá (aviso e erro não expiram) |
| E4 | Navegar até a região "Notificações"; Tab até "Fechar notificação"; Enter | O aviso sai. Escape, com o foco no cartão, também dispensa |

## Fluxo F — Menu móvel (VoiceOver no iOS ou janela estreita, 390 px)

| # | Ação | O que deve ser anunciado |
|---|---|---|
| F1 | Tab desde o início | "Pular para o conteúdo principal" → "Vet do Rim — Início" → "Mudar para modo escuro" (ou claro) → "Abrir menu", **recolhido** |
| F2 | Enter em "Abrir menu" | Navegação "Navegação mobile", com o foco em "Blog Científico"; depois "Ferramentas", "Lab Evolution", "Entrar". O botão passa a **expandido** |
| F3 | Escape | O menu fecha e o foco volta ao botão do menu |

## Achados já conhecidos pelo axe (não precisa reconfirmar)

- O link do logotipo tem `aria-label` ("Vet do Rim", "Vet do Rim — Início", "Vet do Rim — Voltar ao site") que **não contém** o texto visível "Nefrologia e Urologia Veterinária" (WCAG 2.5.3). Quem usa controle por voz e fala o texto visível pode não acionar o link.
- A aba "Laboratorial" da planilha mostra a contagem de exames, mas o nome acessível é só "Laboratorial" (2.5.3).

## Registro da execução (preencher)

Executor: ____________ Data: ____________ Leitor/versão: ____________ Navegador/versão: ____________ Sistema: ____________

| Passo | OK | Falha | O que foi anunciado (se diferente) | Observação |
|---|---|---|---|---|
| A1 | | | | |
| A2 | | | | |
| A3 | | | | |
| A4 | | | | |
| A5 | | | | |
| A6 | | | | |
| A7 | | | | |
| A8 | | | | |
| A9 | | | | |
| A10 | | | | |
| B1 | | | | |
| B2 | | | | |
| B3 | | | | |
| B4 | | | | |
| B5 | | | | |
| C1 | | | | |
| C2 | | | | |
| C3 | | | | |
| C4 | | | | |
| C5 | | | | |
| C6 | | | | |
| D1 | | | | |
| D2 | | | | |
| D3 | | | | |
| E1 | | | | |
| E2 | | | | |
| E3 | | | | |
| E4 | | | | |
| F1 | | | | |
| F2 | | | | |
| F3 | | | | |

Não escreva nomes reais, e-mails ou dados clínicos nesta tabela nem no STATUS (invariante 7 do `.claude/CLAUDE.md`).
