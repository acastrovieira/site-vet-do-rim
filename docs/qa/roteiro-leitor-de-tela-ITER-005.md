# Roteiro de leitor de tela — ITER-005 (rascunho do AC24)

**Story:** `docs/stories/ITER-005.acessibilidade-e-ux.md` · **Autor:** @qa (Quinn) · **Versão:** rascunho da Onda 0b, 2026-12-02
**Quem executa:** o dono (ou quem ele indicar), no AC24a. **Não bloqueia o Done** da story.
**Quando executar:** depois da Onda 5 (com a tela de IRIS unificada, o `Field` e a alternativa dos gráficos prontos). Se for executado antes, vários passos vão falhar de propósito: é o comportamento de hoje.

> Este roteiro é a única verificação com leitor de tela real. Os agentes não têm leitor de tela; a conformidade WCAG 2.1 AA completa só é afirmada depois que este roteiro for executado e o resultado colado no `docs/STATUS.md`.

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

| # | Faça | O esperado (o leitor deve...) |
|---|---|---|
| 1.1 | Abra a página. Aperte `Tab` uma vez. | Falar "Pular para o conteúdo principal, link". Apertar `Enter` leva ao conteúdo da página. |
| 1.2 | Aperte `H` (NVDA) até chegar ao título principal. | Ler o título da página como "título nível 1". |
| 1.3 | Vá com `Tab` até os botões de espécie (Cão / Gato). | Falar o nome **sem emoji** ("Cão, botão, pressionado" ou "Cão, botão de alternância, ativado"). O botão que não está escolhido é lido como "não pressionado" / "desativado". |
| 1.4 | No botão não escolhido, aperte `Espaço`. | O leitor confirma a mudança ("pressionado"). Ao voltar para o outro botão, ele agora é "não pressionado". |
| 1.5 | Faça o mesmo com os botões de linguagem (Tutor / Veterinário). | Mesmo comportamento do 1.3 e 1.4, nome sem emoji. |
| 1.6 | Vá com `Tab` até o campo de creatinina. | Falar o **nome do campo** ("Creatinina sérica"), que é obrigatório, a **unidade** (mg/dL) e a dica de valor normal. **Não** deve falar só "0,00" nem "campo de edição" sem nome. |
| 1.7 | Repita para SDMA, UPC e pressão arterial. | Cada campo fala o próprio nome e a unidade/dica. Nenhum campo fica "sem nome". |
| 1.8 | No campo de creatinina, digite `3,5` (ou `3.5`, conforme o campo aceitar). Não aperte mais nada por 3 segundos. | O leitor **anuncia sozinho** o resultado (por exemplo, "Estágio 3", e a base: creatinina, SDMA ou ambos), sem você precisar ir até ele. Deve anunciar uma vez, sem repetir a cada tecla. |
| 1.9 | Mude o valor para `1,0`. | Anuncia o novo estágio (estágio 1) uma vez. |
| 1.10 | Volte a `3,5`. Navegue com `Seta para baixo` (NVDA) pelo resultado. | Ler o estágio, os subestágios (proteinúria, pressão, se preenchidos) e **o aviso** de que o resultado precisa ser confirmado pelo médico-veterinário. O aviso aparece junto do resultado. |
| 1.11 | No resultado do estágio 3, procure links com `Tab`. | **Não** há link "Criar conta grátis" nem convite para "desbloquear" o resultado. Se houver convite de acesso profissional, ele fala em aprovação e leva para "Entrar" (`/auth/login`). |
| 1.12 (T) | Repita 1.6 e 1.10 no tema escuro. | Mesmo resultado. (Em paralelo, observe se o texto está legível na tela.) |
| 1.13 | Abra o endereço antigo `/ferramentas/calculadora-tfg`. | Cai na mesma tela de estadiamento (redirecionamento), sem erro. |

## 2. Formulário público com erro — controle de peso, `/ferramentas/controle-de-peso`

| # | Faça | O esperado |
|---|---|---|
| 2.1 | Abra a página. Use `Tab` até o botão "Registrar primeiro peso" e aperte `Enter`. | O formulário abre. O leitor fala o primeiro campo (nome do paciente) ou o título do formulário. |
| 2.2 | Sem preencher nada, vá com `Tab` até "Salvar Registro" e aperte `Enter`. | O leitor **anuncia um resumo** dos erros (quantos e quais campos) e o **foco vai para o primeiro campo com erro** (nome do paciente). |
| 2.3 | No campo onde o foco parou, escute. | O leitor fala o nome do campo, que ele é **inválido** ("inválido" / "entrada inválida") e **a mensagem de erro** daquele campo. |
| 2.4 | Aperte `Tab` para os próximos campos com erro. | Cada campo com erro fala seu nome, "inválido" e sua própria mensagem. Campos sem erro **não** falam "inválido". |
| 2.5 | Volte ao nome do paciente e digite "Rex Teste". Saia do campo com `Tab` e volte com `Shift + Tab`. | O campo não é mais lido como inválido e a mensagem de erro dele não é mais lida. |
| 2.6 | Preencha os campos restantes (espécie, peso, escore) só com teclado e salve. | Salva sem erro. O foco **não** pula para lugar inesperado. O leitor fala alguma confirmação ou o registro aparece na lista ao navegar. |
| 2.7 (T) | Repita 2.2 e 2.3 no tema escuro. | Mesmo resultado. |

## 3. Planilha gratuita — `/ferramentas/planilha-laboratorial`

### 3a. Formulário com erro (novo paciente)

| # | Faça | O esperado |
|---|---|---|
| 3.1 | Vá com `Tab` até "Cadastrar Primeiro Paciente" e aperte `Enter`. | Abre uma janela (diálogo) chamada "Novo Paciente". O leitor fala "diálogo, Novo Paciente" e o foco já está no campo "Nome do Pet". |
| 3.2 | Sem preencher, vá até "Salvar Paciente" e aperte `Enter`. | Resumo dos erros anunciado; foco no **primeiro campo inválido**; o campo fala o nome, "inválido" e a mensagem ("Nome do pet é obrigatório"). |
| 3.3 | Aperte `Tab` várias vezes. | O foco **fica dentro** da janela (não vai para a página de trás). |
| 3.4 | Aperte `Esc`. | A janela fecha e o foco volta ao botão que a abriu. |
| 3.5 | Abra de novo e cadastre "Rex Teste" / "Tutor Teste". | O painel do paciente abre; o leitor lê o nome como título. |

### 3b. Exames e alternativa dos gráficos

| # | Faça | O esperado |
|---|---|---|
| 3.6 | Use "Adicionar Exame" e cadastre **dois** exames, em datas diferentes, com o parâmetro "Ureia" (valores de teste, por exemplo 45 e 60). | Os dois exames são salvos só com teclado. |
| 3.7 | Vá até as abas e use `Tab`/setas até "Gráficos"; aperte `Enter`. | O leitor fala "aba, Gráficos, selecionada" (o nome falado começa pelo texto que aparece na tela). |
| 3.8 | Vá com `Tab` até os botões de parâmetro (ex.: "Ureia"). | Cada botão fala o nome do parâmetro e se está **pressionado** (selecionado) ou não. `Espaço` alterna. |
| 3.9 | Procure a alternativa em texto do gráfico (tabela ou resumo) com `Tab` ou com as setas. | Existe uma versão em texto com **as mesmas informações** do gráfico: datas, valores, unidade e faixa de referência. O gráfico tem um nome falado (ex.: "Evolução de Ureia"). |
| 3.10 | Desmarque "Ureia" (Espaço) e marque outro parâmetro, se houver. | A alternativa em texto **acompanha** a seleção (some ou muda junto com o gráfico). |
| 3.11 | Em toda a planilha, observe se alguma informação só é dada por cor. | Nenhuma: tudo que a cor indica também está em texto. |

## 4. Celular (VoiceOver no iPhone ou TalkBack no Android)

Repita, deslizando o dedo em vez de `Tab`:

| # | Faça | O esperado |
|---|---|---|
| 4.1 | IRIS: 1.3, 1.6, 1.8 e 1.10. | Mesmos resultados: botões com estado, campos com nome e unidade, resultado anunciado, aviso lido. |
| 4.2 | Controle de peso: 2.2 e 2.3. | Resumo de erros anunciado; o foco vai ao primeiro campo com erro; o erro é lido. |
| 4.3 | Planilha: 3.1, 3.2 e 3.9. | Diálogo anunciado; erro lido; alternativa em texto do gráfico encontrada. |

---

## 5. Como registrar o resultado (AC24a)

Cole no `docs/STATUS.md`, sem dados pessoais, uma tabela assim:

| Data | Leitor + navegador + aparelho | Passos OK | Passos que falharam (número e o que aconteceu, em poucas palavras) | Não testados |
|---|---|---|---|---|
| aaaa-mm-dd | NVDA 20xx + Chrome + Windows | 1.1-1.13, 2.1-2.7, ... | ex.: "1.8: o resultado não foi anunciado" | ex.: "3.10: só havia um parâmetro" |

Falhas viram follow-up para o @dev, com o número do passo. Fora desta story (entram no roteiro da `ITER-005.1`): tabela evolutiva do `/lab`, toast de erro, diálogo de confirmação do `/lab` e a página de erro do `/lab`.
