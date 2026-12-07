## B-73: `error` vazio do servidor usa o texto reserva no lançamento manual e na reserva do laudo (story REL-FIX-033)

### O que muda no app
- Novo módulo puro `web/src/lib/lab/server-error-text.ts`: `usableServerErrorText` (só aceita texto do servidor com conteúdo; vazio, só espaços ou não string viram `undefined`) e `withUsableServerError` (aplica a mesma regra ao resultado de `requestJsonMutation`).
- `ManualExamForm.tsx` (lançamento manual de exame): quando o servidor recusa com `error` vazio ou em branco, a tela mostra a mensagem reserva do envio, e não um aviso vazio.
- `LaudoUploader.tsx` (reserva do envio do laudo): mesma regra; `error` vazio ou em branco cai em `GENERIC_UPLOAD_ERROR`.
- Teste novo: `web/tests/unit/server-error-text.test.ts` (18 testes, com prova por fonte nos dois componentes).
- Nenhuma rota, migration ou workflow muda.

### Verificação
- Gate do `@qa`: **CONCERNS na iteração 1, PASS na iteração 2**. A pendência low que resta (TEST-RF33-04) vai para a **B-87** (linha nova).
- Gate local nesta branch, depois do rebase sobre `76cab24`: `lint`, `typecheck`, `npm test` 1709/1709, "Piso de cobertura: OK.", `check:migrations` PASS.
- **Não conferido em navegador.**
- Condições do gate: COND-RF33-01 (CI deste PR verde), COND-RF33-02 (rebase e gate local, cumprida acima) e COND-RF33-03 (conferência em navegador, com o dono, junto da A-09).

### Plano
- B-73 passa a "Implementada, aguardando CI do PR e merge".
- Linhas novas: **B-84** (mesmo problema no registro de óbito do paciente, achado no gate) e **B-87** (o que sobra do gate da `REL-FIX-033`).
- Este PR também traz o registro de pós-merge do B-67 (PR #96): `main` e produção em `76cab24`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01PWbS3nirDhHk4LnJT2TDx7
