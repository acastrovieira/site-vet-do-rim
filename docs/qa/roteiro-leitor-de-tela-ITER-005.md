# Roteiro de leitor de tela — ITER-005 (AC24)

**Story:** `docs/stories/ITER-005.acessibilidade-e-ux.md` · **Autores:** @qa (Quinn), rascunho da Onda 0b; @dev (Dex), versão final da Onda 5 com as telas e rótulos implementados · **Versão:** 1.2, 2026-12-02 (1.1: passo 1.8a, erro "Resultado não é válido" nos campos opcionais da IRIS; 1.2: os 4 campos da IRIS passaram a ser campos de texto com teclado decimal, placeholder "Ex: 2,4" e passo 1.8b da vírgula decimal, acrescentados pelo @qa no re-gate da iteração 3)
**Quem executa:** o dono (ou quem ele indicar), no AC24a. **Não bloqueia o Done** da story.
**Quando executar:** a partir da Onda 5 (tela de IRIS unificada, `Field`, resumo de erros e alternativa dos gráficos já no código).

> **Limitação declarada.** Este roteiro é a única verificação com leitor de tela real. **Nenhum agente testou com leitor de tela real** (o ambiente não tem NVDA, VoiceOver nem TalkBack). O que foi provado por máquina (axe nas rotas públicas, árvore de acessibilidade e teclado no Playwright: `web/tests/e2e/accessibility-axe.spec.ts`, `accessibility-keyboard.spec.ts`, `iris-unificada.spec.ts`) não diz o que um leitor **anuncia**. A conformidade WCAG 2.1 AA completa só é afirmada depois que este roteiro for executado e o resultado colado no `docs/STATUS.md`.

**O que mudou na versão final (para quem leu o rascunho):** a tela de IRIS é **um formulário com botão de envio** (não calcula enquanto você digita); a espécie **começa sem escolha**; campos obrigatórios trazem "(obrigatório)" no próprio rótulo; cada envio com erro gera um **resumo** ("2 campos com erro: …") numa região de status e leva o foco ao primeiro campo com erro; a alternativa dos gráficos é um bloco "Ver dados do gráfico em tabela" que abre e fecha.

---

## 0. Antes de começar

**Escolha ao menos dois leitores** (um de computador e um de celular):

| Onde | Leitor | Navegador | Como ligar / desligar |
|---|---|---|---|
| Windows | **NVDA** (gratuito, nvaccess.org) | Chrome ou Firefox | `Ctrl + Alt + N` liga; `Insert + Q` desliga |
| Mac | **VoiceOver** (já vem no Mac) | Safari | `Cmd + F5` liga e desliga |
| iPhone | **VoiceOver** | Safari | Ajustes > Acessibilidade > VoiceOver (ou triplo clique no botão lateral, se configurado) |
| Android | **TalkBack** | Chrome | Ajustes > Acessibilidade > TalkBack |

**Teclas que o roteiro usa no computador:**

| Ação | NVDA | VoiceOver (Mac) |
|---|---|---|
| Ir para o próximo controle (campo, botão, link) | `Tab` | `Tab` |
| Voltar ao controle anterior | `Shift + Tab` | `Shift + Tab` |
| Ler a próxima linha de texto | `Seta para baixo` | `Ctrl + Option + Seta para a direita` |
| Ir para o próximo título | `H` | `Ctrl + Option + Cmd + H` |
| Apertar um botão | `Espaço` ou `Enter` | `Espaço` ou `Ctrl + Option + Espaço` |
| Parar a fala | `Ctrl` | `Ctrl` |

**No celular:** deslizar um dedo para a direita vai ao próximo item; toque duplo aciona; deslizar para a esquerda volta.

**Preparação:**
1. Use uma janela anônima/privada (sem dados salvos de outros testes).
2. Teste uma vez no **tema claro** e, se possível, repita os passos marcados com (T) no **tema escuro** (botão de tema do site ou o tema do sistema).
3. Use só dados de teste. **Não digite** nome real de paciente, tutor, e-mail ou telefone. Sugestões: paciente "Rex Teste", tutor "Tutor Teste".
4. Para cada passo, marque **OK**, **Falhou** ou **Não deu para testar** e anote em poucas palavras o que o leitor falou (sem copiar dados pessoais).

---

## 1. Estadiamento IRIS — `/ferramentas/estadiamento-iris`

Tela única (a antiga `/ferramentas/calculadora-tfg` redireciona para cá). Ordem dos controles: Espécie (Cão, Gato) → Linguagem (Tutor, Veterinário) → Creatinina → SDMA → UPC → Pressão → botão "Classificar faixa de estadiamento IRIS".

| # | Faça | O esperado (o leitor deve...) |
|---|---|---|
| 1.1 | Abra a página. Aperte `Tab` uma vez. | Falar "Pular para o conteúdo principal, link". Apertar `Enter` leva ao conteúdo da página. |
| 1.2 | Aperte `H` (NVDA) até chegar ao título principal. | Ler "Estadiamento IRIS da DRC", título nível 1. |
| 1.3 | Vá com `Tab` até os botões de espécie. | Ao entrar no grupo, falar "Espécie" (e "obrigatório"); os botões "Cão" e "Gato" **sem emoji**, ambos "não pressionado" (a espécie começa sem escolha). |
| 1.4 | No botão "Gato", aperte `Espaço`. | Confirmar "pressionado". Ao voltar para "Cão" com `Shift + Tab`, ele é "não pressionado". |
| 1.5 | Vá aos botões do grupo "Linguagem" ("Tutor", "Veterinário"). | "Tutor" começa "pressionado". `Espaço` em "Veterinário" o torna pressionado e "Tutor" deixa de estar. Nomes sem emoji. |
| 1.6 | Vá com `Tab` até o campo de creatinina. | Falar o nome "Creatinina sérica (mg/dL)", **obrigatório**, e a dica ("IRIS 2026: cão < 1,4 · gato < 1,6 no estágio 1" e, com a espécie escolhida, "Normal: < 1,6" para gato). **Não** deve falar só "Ex: 2,4" nem "campo de edição" sem nome. O tipo do controle é **campo de texto** ("editar"/"campo de edição"; desde a correção da vírgula os campos não são mais "botão giratório"/"caixa de rotação" e não respondem a setas para cima/baixo: isso é esperado). |
| 1.7 | Repita para "SDMA (µg/dL)", "Razão UPC (proteína/creatinina urinária)" e "Pressão arterial sistólica (mmHg)". | Cada campo fala o próprio nome e a dica ("Opcional — …" e "Normal: < …"). Nenhum campo fica "sem nome"; a unidade não é lida duas vezes. |
| 1.8 | Recarregue a página. Sem escolher espécie e sem preencher nada, vá até "Classificar faixa de estadiamento IRIS" e aperte `Enter`. | O leitor anuncia o **resumo** "2 campos com erro: Espécie, Creatinina sérica (mg/dL)." e o **foco vai ao botão "Cão"** (primeiro campo com erro). Ao chegar à creatinina, ela é lida como **inválida** com a mensagem "Creatinina inválida (0–30 mg/dL)". |
| 1.8a | Escolha "Gato", digite `3.5` na creatinina e `0` em "Razão UPC (proteína/creatinina urinária)". Aperte `Enter`. Depois apague o `0` (campo em branco) e aperte `Enter` de novo. | No primeiro envio: o leitor anuncia o resumo "1 campo com erro: Razão UPC (proteína/creatinina urinária)."; o **foco vai ao campo UPC**, lido como **inválido** com a mensagem "Resultado não é válido"; **nenhum resultado** aparece nem é anunciado. No segundo envio: o estágio é anunciado (como no 1.9) e, no resultado, a proteinúria aparece como "Não avaliado". (Regra do dono, 2026-12-02: zero digitado em SDMA, UPC ou pressão é inválido; em branco é não avaliado.) |
| 1.8b | Recarregue a página. Escolha "Cão", digite `1,5` (com **vírgula**) na creatinina e `0,05` em "Razão UPC (proteína/creatinina urinária)". Aperte `Enter`. Depois troque o UPC por `1,5,2` e aperte `Enter`. | No primeiro envio: o leitor anuncia "Estágio 2 — DRC Leve, …" (**não** Estágio 4) e, no resultado, a proteinúria é "Não Proteinúrico". Ao voltar ao campo, ele lê o valor digitado com vírgula. No segundo envio: resumo "1 campo com erro: Razão UPC (proteína/creatinina urinária)."; foco no UPC, lido como **inválido** com "Resultado não é válido"; nenhum resultado anunciado. |
| 1.9 | Recarregue a página. Escolha "Gato", digite `3.5` na creatinina e aperte `Enter` (ou acione o botão). | O leitor anuncia **uma vez**, sozinho: "Estágio 3 — DRC Moderada, via creatinina. O resultado precisa ser confirmado pelo médico-veterinário." O foco **não** sai do lugar. |
| 1.10 | Mude a creatinina para `1.0`. | O resultado some **em silêncio** (nada é anunciado) e aparece a mensagem "Insira a creatinina sérica para calcular o estadiamento". Aperte `Enter`: anuncia o estágio 1 uma vez. |
| 1.11 | Volte a `3.5`, envie, e navegue com `Seta para baixo` (NVDA) pelo resultado. | Ler o título do estágio (nível 2), o subtítulo, "via creatinina", **o aviso** "O resultado precisa ser confirmado pelo médico-veterinário.", a descrição, as métricas, os subestágios preenchidos, "Próximos passos" (ou "Pontos de avaliação" na linguagem Veterinário) e "Observações para interpretação — IRIS 2026". Trocar a linguagem **não** apaga o resultado nem é anunciada. |
| 1.12 | No resultado, procure links com `Tab`. | **Não** há link "Criar conta grátis", "prontuário" nem convite para "desbloquear" o resultado. |
| 1.13 (T) | Repita 1.6, 1.9 e 1.11 no tema escuro. | Mesmo resultado. (Em paralelo, observe se o texto está legível na tela.) |
| 1.14 | Abra o endereço antigo `/ferramentas/calculadora-tfg`. | Cai na mesma tela de estadiamento (redirecionamento), sem erro. |

## 2. Formulário público com erro — controle de peso, `/ferramentas/controle-de-peso`

| # | Faça | O esperado |
|---|---|---|
| 2.1 | Abra a página. Use `Tab` até o botão "Registrar primeiro peso" e aperte `Enter`. | O formulário "Novo Registro" abre. Os campos são: "Nome do paciente (obrigatório)", "Data (obrigatório)", "Espécie (obrigatório)", "Peso atual (kg) (obrigatório)", "Escore de Condição Corporal (ECC) (obrigatório)" e "Observações". |
| 2.2 | Sem preencher nada, vá com `Tab` até "Salvar Registro" e aperte `Enter`. | O leitor **anuncia um resumo** dos erros, no formato "4 campos com erro: Nome do paciente, Espécie, Peso atual (kg), Escore de Condição Corporal (ECC)." (a Data já vem preenchida), e o **foco vai para "Nome do paciente"**. |
| 2.3 | No campo onde o foco parou, escute. | O leitor fala o nome do campo, que ele é **inválido** ("inválido" / "entrada inválida"), a dica e **a mensagem de erro** "Informe o nome do paciente". |
| 2.4 | Aperte `Tab` para os próximos campos com erro. | Cada campo com erro fala seu nome, "inválido" e a própria mensagem ("Selecione a espécie", …). Campos sem erro **não** falam "inválido". O botão do ECC fala "Escore de Condição Corporal (ECC)" seguido do valor ("Selecione o ECC (1–9)…") e a mensagem "Selecione o ECC" (botão não recebe "inválido"; o erro vem pela descrição). |
| 2.5 | Volte ao nome do paciente e digite "Rex Teste". Saia do campo com `Tab` e volte com `Shift + Tab`. | O campo não é mais lido como inválido e a mensagem de erro dele não é mais lida. |
| 2.6 | No botão do ECC, aperte `Enter`. | Ele fala "expandido"; `Tab` percorre as opções ("ECC 1 — …" a "ECC 9 — …"); `Enter` escolhe, o menu fecha ("recolhido") e o botão passa a falar o ECC escolhido. |
| 2.7 | Preencha os campos restantes (espécie, peso) só com teclado e salve. | Salva sem erro. O registro aparece no histórico ao navegar; o botão "Exportar CSV" aparece. |
| 2.8 (T) | Repita 2.2 e 2.3 no tema escuro. | Mesmo resultado. |

## 3. Planilha gratuita — `/ferramentas/planilha-laboratorial`

### 3a. Formulário com erro (novo paciente)

| # | Faça | O esperado |
|---|---|---|
| 3.1 | Vá com `Tab` até "Cadastrar Primeiro Paciente" e aperte `Enter`. | Abre uma janela (diálogo) chamada "Novo Paciente". O leitor fala "diálogo, Novo Paciente" e o foco já está no campo "Nome do Pet (obrigatório)". |
| 3.2 | Sem preencher, aperte `Enter` no próprio campo. | Resumo anunciado ("2 campos com erro: Nome do Pet, Nome do Tutor."); o foco fica no **primeiro campo inválido** ("Nome do Pet"), lido como inválido com a mensagem "Nome do pet é obrigatório.". |
| 3.3 | Aperte `Tab` várias vezes. | O foco **fica dentro** da janela (não vai para a página de trás). |
| 3.4 | Aperte `Esc`. | A janela fecha e o foco volta ao botão que a abriu. |
| 3.5 | Abra de novo e cadastre "Rex Teste" / "Tutor Teste". | O painel do paciente abre; o leitor lê o nome como título (nível 2). |

### 3b. Exames e alternativa dos gráficos

| # | Faça | O esperado |
|---|---|---|
| 3.6 | Use "Adicionar Exame" (diálogo "Adicionar Exame Laboratorial") e cadastre **dois** exames, em datas diferentes, com o parâmetro "Ureia" (valores de teste, por exemplo 45 e 60). Os campos da tabela se chamam "Parâmetro 1", "Valor do parâmetro Ureia", "Unidade do parâmetro Ureia", "Referência mínima…", "Referência máxima…". | Os dois exames são salvos só com teclado. Se a data ficar vazia, o resumo "1 campo com erro: Data do Exame…" é anunciado e o foco vai para a data. O bloco "Upload Automático de Exames" fala em acesso profissional e só oferece "Já tenho conta — entrar". |
| 3.7 | No painel, vá até as abas ("Laboratorial 2", "Gráficos", "Paciente", "Avançado"); use as setas até "Gráficos" e aperte `Enter`. | O leitor fala "aba, Gráficos, selecionada" (o nome falado começa pelo texto que aparece na tela; a aba Laboratorial inclui o número de exames). |
| 3.8 | Vá com `Tab` até o grupo "Parâmetros" e o botão "Ureia". | O botão fala "Ureia" e se está **pressionado** (selecionado) ou não. `Espaço` alterna. |
| 3.9 | Vá com `Tab` até "Ver dados do gráfico em tabela" e aperte `Enter`. | O bloco abre ("expandido"). A tabela tem legenda "Ureia: valores por data de exame" (com a unidade entre parênteses, se informada) (e "Referência: …" quando houver), colunas "Data do exame", "Valor", "Situação", uma linha por exame. O gráfico em si **não** é lido (a tabela é a versão equivalente). |
| 3.10 | Desmarque "Ureia" (Espaço) e marque de novo (Enter). | A alternativa em texto **acompanha** a seleção: some com o gráfico ("Selecione ao menos um parâmetro acima.") e volta junto com ele. |
| 3.11 | Em toda a planilha, observe se alguma informação só é dada por cor. | Nenhuma: o parâmetro selecionado tem também um ícone de confirmação; a situação de cada valor está em texto na tabela. |
| 3.12 | Abra a aba "Avançado". | Quatro blocos ("Leitura com Inteligência Artificial", "Sincronização na Nuvem", "Portal do Tutor", "Gestão de Prontuários Completa"), cada um com título nível 3, o texto "Recurso do acesso profissional. O auto cadastro profissional permanece indisponível…" e só o link "Já tenho conta — entrar". Nenhum fala em "conta gratuita". |

## 4. Celular (VoiceOver no iPhone ou TalkBack no Android)

Repita, deslizando o dedo em vez de `Tab`:

| # | Faça | O esperado |
|---|---|---|
| 4.1 | IRIS: 1.3, 1.6, 1.8, 1.8a, 1.8b, 1.9 e 1.11. | Mesmos resultados: botões com estado, campos com nome e unidade, erro do campo opcional lido, resultado anunciado, aviso lido. Ao tocar num campo da IRIS, o teclado que abre é o **numérico com separador decimal** (vírgula ou ponto, conforme o aparelho); digitar `1,5` com ele dá Estágio 2 no cão. Anote qual separador o teclado ofereceu. |
| 4.2 | Controle de peso: 2.2 e 2.3. | Resumo de erros anunciado; o foco vai ao primeiro campo com erro; o erro é lido. |
| 4.3 | Planilha: 3.1, 3.2, 3.7 e 3.9. | Diálogo anunciado; erro lido; alternativa em texto do gráfico encontrada. |

---

## 5. Como registrar o resultado (AC24a)

Cole no `docs/STATUS.md`, sem dados pessoais, uma tabela assim:

| Data | Leitor + navegador + aparelho | Passos OK | Passos que falharam (número e o que aconteceu, em poucas palavras) | Não testados |
|---|---|---|---|---|
| aaaa-mm-dd | NVDA 20xx + Chrome + Windows | 1.1-1.14, 2.1-2.8, ... | ex.: "1.9: o resultado não foi anunciado" | ex.: "3.10: só havia um parâmetro" |

Falhas viram follow-up para o @dev, com o número do passo. Fora desta story (entram no roteiro da `ITER-005.1`): tabela evolutiva do `/lab`, toast de erro, diálogo de confirmação do `/lab` e a página de erro do `/lab`.
