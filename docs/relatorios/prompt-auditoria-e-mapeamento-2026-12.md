# Prompt de auditoria e mapeamento — Vet do Rim (para colar numa sessão nova)

Preparado em 2026-12-14 pelo orquestrador, a pedido do dono (o bloco abaixo é o texto entregue ao dono no chat). Serve para abrir uma sessão cuja única entrega é **um relatório de auditoria e um mapa do que fazer depois**, para o dono decidir item por item. A sessão de auditoria não corrige nada.

Estado de partida: [`handoff-2026-12-13b-orquestrador.md`](handoff-2026-12-13b-orquestrador.md). Auditoria anterior: [`auditoria-geral-2026-12-04.md`](auditoria-geral-2026-12-04.md) (nota 73/100).

## Como usar

Copie o bloco abaixo, inteiro, como primeira mensagem de uma sessão nova do Claude Code neste repositório.

```text
Auditoria e mapeamento do projeto Vet do Rim. Sou o dono e médico veterinário; não sou programador.
Objetivo: encontrar falhas, quebras, bugs e vulnerabilidades, mapear o projeto e me entregar uma lista
de sugestões de correção e de melhoria para EU decidir o que implementar. Você não corrige nada nesta sessão.

Leia antes de tudo, nesta ordem, sem pular:
1. .claude/CLAUDE.md
2. O handoff mais recente do orquestrador:
   git fetch origin main claude/modest-dijkstra-56jew1
   Se existir docs/relatorios/handoff-2026-12-13b-orquestrador.md (no main ou na branch
   claude/modest-dijkstra-56jew1), leia esse. Se não existir, leia
   git show origin/claude/modest-dijkstra-56jew1:docs/relatorios/handoff-2026-12-13-orquestrador.md
3. docs/STATUS.md (a linha `main` é muito longa: leia o começo dela e o resto do arquivo inteiro)
4. docs/plano-conclusao-2026-12.md (seções 1, 2, 4 e 6 inteiras; no backlog, toda linha que não esteja
   "Concluída"). Se o main ainda não tiver as linhas B-132 em diante, leia o plano da branch
   claude/modest-dijkstra-56jew1 com git show.
5. docs/relatorios/auditoria-geral-2026-12-04.md (a régua da nota e os achados anteriores)
6. docs/stories/ITER-001.integridade-dado-clinico.md, tabela "Decisões do dono", e
   docs/clinical/iter-001-golden-cases-pacote-de-assinatura.md, seções 6 e 7 (minhas respostas de
   2026-12-13). Se o main ainda não as tiver, leia da branch claude/modest-dijkstra-56jew1.

Regras:
- Só leitura. Nenhuma mudança em web/, supabase/, .github/, .aiox-core/ nem .claude/CLAUDE.md. Nada em
  produção; você não tem credencial de produção e não deve pedir. O que só dá para saber em produção vira
  uma pergunta para mim, com a consulta somente leitura pronta para eu rodar (só contagens, booleanos e
  nomes; nunca PII).
- Outra sessão está trabalhando na branch claude/modest-dijkstra-56jew1. Não faça push nela, não mexa em
  PR dela e não mexa nos PRs do Dependabot. Use só a branch que esta sessão recebeu.
- Não invente: todo achado tem arquivo:linha, o comando que o mostra e a saída. O que você não conseguiu
  verificar vai como "não verificado", nunca como fato. Número, hash, run e data só de saída de comando
  ou de arquivo citado. Se não souber, diga que não sabe.
- Não avalie mérito clínico. Valor de referência, corte, dose e fórmula: você só aponta divergência entre
  lugares do repositório ou falta de fonte; quem decide o valor sou eu. Nenhum valor clínico de memória.
- Sem PII em nenhum arquivo, commit ou PR (o repositório é público).
- Se o sistema de permissões negar algo, não contorne: me diga.
- Não abra o épico do vínculo tutor→veterinário.
- Respostas diretas, em português, linguagem simples quando for para mim.

Passo 1 — Gates e mapa (antes de opinar):
- Rode da raiz e registre a saída: npm run lint, npm run typecheck, npm test (total e "Piso de cobertura"),
  npm run check:migrations, npm run audit:staging; em web/: npm audit --omit=dev e npm run build.
  O que não rodar no ambiente fica registrado como "não rodado", com o motivo.
- Gere o mapa com graphify (comandos no CLAUDE.md). Se a instalação for negada, registre e siga sem ele.
- Estado do GitHub: CI do main, PRs abertos, workflows agendados vermelhos.

Passo 2 — Auditoria por eixo (no máximo 3 agentes em paralelo, cada um em worktree próprio, sem push):
A. Dado clínico: leitor de laudo, números pt-BR, unidades, classificação por faixa, calculadoras (contidas
   e liberadas), exportação. Procure onde um valor pode ser lido, convertido, arredondado ou mostrado errado.
B. Segurança: autorização por clínica em TODAS as rotas de web/src/app/api (authorizeClinicAccess; service
   role só depois de autorizar), RLS e FORCE RLS de cada tabela, funções SECURITY DEFINER, storage, rotas
   de cron (CRON_SECRET), CSP e cabeçalhos, CSRF, rate limit, segredos em código ou em NEXT_PUBLIC_*,
   dependências vulneráveis, Edge Function parse-laudo.
C. LGPD e PII: logs, eventos, relatórios, exportações, retenção, o que é enviado para a IA.
D. Confiabilidade: tratamento de erro, estados de falha na tela, concorrência (abas, reenvio), cota de IA,
   laudos presos, cron, backup e restauração.
E. Testes e CI: o que não tem teste, teste que não testa o que diz, E2E que nunca rodou (autenticado),
   workflows dormentes ou vermelhos, instabilidade.
F. Usabilidade e acessibilidade: fluxos do /lab, do portal e das ferramentas públicas no celular e no
   computador; textos que confundem; o que um veterinário precisaria e não encontra.
G. Arquitetura e manutenção: duplicação, código morto, acoplamento, migrations, tipos, documentação que
   contradiz o código ou o STATUS.
H. Produção x repositório: tudo o que o STATUS marca como "sem evidência", "pendente" ou "não verificado".
Para cada eixo: o que foi olhado, como, e o que NÃO foi olhado.

Passo 3 — Conferência independente:
Um segundo agente (@qa) reproduz cada achado alto ou crítico a partir do arquivo:linha e do comando, sem
ler o raciocínio do primeiro. Achado que não reproduz sai da lista ou vira "hipótese".

Passo 4 — Entregas (documentos novos; nada mais muda):
1. docs/relatorios/auditoria-geral-<data>.md, no formato da auditoria de 2026-12-04: nota com a mesma régua
   (e a comparação com 73/100), gates executados, mapa, achados novos, o que está pronto, o que falta.
   Cada achado: ID, eixo, severidade (crítico, alto, médio, baixo), verificado ou hipótese, evidência
   (arquivo:linha, comando, saída) e o efeito para o usuário ou para o paciente em uma frase simples.
2. docs/relatorios/sugestoes-para-o-dono-<data>.md: a lista que eu vou avaliar. Uma linha por sugestão, com:
   - o que é (uma frase, sem jargão);
   - tipo: correção de falha, vulnerabilidade, melhoria ou ajuste;
   - POR QUÊ: o achado ou a evidência que a motiva (com o ID) e o que acontece se eu não fizer;
   - quanto custa (estimativa em dias) e o que arrisca ao fazer;
   - do que depende (outra sugestão, linha do plano, decisão ou ação minha, produção);
   - se já existe linha no plano (qual) ou se é nova;
   - sua recomendação: fazer agora, fazer depois ou não fazer, com o motivo;
   - campo em branco para a minha decisão: ( ) implementar ( ) não implementar ( ) depois. Obs.:
   Separe em três blocos: "corrigir" (falhas, quebras, bugs, vulnerabilidades), "melhorar" (iteração e
   melhoria) e "decidir" (o que só anda com resposta minha). Ordene cada bloco por risco para o paciente
   e para dado pessoal primeiro, depois por custo.
3. No mesmo arquivo, uma proposta de sprints: para cada sprint, objetivo, sugestões incluídas, ordem,
   o que pode ir em paralelo (nunca dois itens do mesmo arquivo) e o que espera por mim.
4. Texto proposto das linhas novas do plano (formato da tabela, numeração livre indicada no handoff),
   SEM editar o plano: o plano só muda depois que eu marcar as decisões.
5. Um resumo "para o dono" de uma página, em linguagem simples: os 5 maiores riscos de hoje, o que eu
   preciso decidir primeiro e o que eu preciso fazer com as minhas mãos (painéis, produção).

Passo 5 — Comigo:
Depois da conferência do @qa, abra um PR só de documentação com os relatórios e me avise; não mescle sem
eu dizer. Depois me conduza pela lista de sugestões, um bloco por mensagem, perguntando "implementar /
não implementar / depois" por linha. Não sugira resposta clínica e não preencha campo que eu não respondi.
Só minhas respostas no chat valem como decisão. Ao final, grave as respostas no arquivo de sugestões e
me mostre a fila resultante; a atualização do plano fica para a sessão do orquestrador.

Entradas que já existem e não devem ser redescobertas como novidade (cite e siga em frente):
- as linhas abertas do plano de conclusão, inclusive as que nasceram da assinatura dos golden cases em
  2026-12-13 (biblioteca de faixas da literatura, conversão de unidades e de BUN, calculadora de IRA);
- as pendências do dono listadas no handoff;
- os achados da auditoria de 2026-12-04 ainda abertos (diga quais continuam abertos e quais fecharam).
```

## O que esperar da sessão de auditoria

- Dois documentos novos em `docs/relatorios/` e um PR só de documentação, que não é mesclado sem o dono dizer.
- A sessão de auditoria não toca na branch `claude/modest-dijkstra-56jew1` nem no plano; a atualização do plano com o que o dono aprovar é feita pela sessão do orquestrador.
- Nenhuma mudança de código. As correções começam depois que o dono marcar as decisões, pelo fluxo normal (`@sm`, `@po`, `@dev`, `@qa`, orquestrador), um PR por item.
- Cada sugestão chega com o porquê, o custo, o risco de fazer e o risco de não fazer; a decisão é sempre do dono.

## Notas da conferência independente (não fazem parte do bloco)

O bloco acima é o registro do texto entregue ao dono em 2026-12-14 e não foi alterado depois. A conferência do `@qa` apontou o que segue; quem usar o bloco deve levar em conta:

1. **Abertura do PR (Passo 5).** O `.claude/CLAUDE.md` reserva `git push` e a criação de PR ao `@devops`. O pedido de abrir o PR, no bloco, é do dono; a sessão de auditoria cumpre esse passo pelo `@devops`, só na branch que recebeu, e não mescla sem o dono dizer.
2. **Numeração das linhas propostas (item 4 das entregas).** A sessão do orquestrador continua usando a numeração do plano (B-139 já está em uso; a próxima livre muda a cada item). Para não repetir número, a auditoria usa números provisórios (`PROV-01`, `PROV-02`, ...); o número definitivo é dado pelo orquestrador quando o dono aprovar.
3. **Pendências do dono mais antigas.** O handoff "13b" não repete o §3.3 do [handoff de 2026-12-13](handoff-2026-12-13-orquestrador.md) (D-10, D-11 item 1, F-07, A-06 e as demais). A auditoria lê os dois.
4. **Condições "se o `main` ainda não tiver".** Depois do PR que trouxe este arquivo, o `main` já tem o handoff "13b", as linhas B-132 em diante e as seções 6 e 7 do pacote; se a branch `claude/modest-dijkstra-56jew1` não existir mais, o `git fetch` dela falha e basta o `main`.
5. **"Só nomes" nas consultas de produção.** Quer dizer nomes de tabela, função ou política; nunca nome de pessoa, de animal ou de clínica.
6. **Escopo proibido.** Além do que o bloco lista, a auditoria não altera o resto de `.claude/` nem documentos existentes em `docs/`: só cria os relatórios novos.
7. **Story.** A auditoria não parte de uma story em `docs/stories/`; se o dono quiser uma, o `@sm` a abre antes.
