# Arquivo histórico de documentação

- **Criado em:** 2026-12-01, pela story `ITER-000` (Sprint 0 de `docs/plano-iteracao-2026-12.md`).
- **O que é:** documentos que já foram ativos e foram superados por documentos mais novos, pelo código ou pelos fatos. Foram **movidos**, não apagados, preservando a subpasta de origem (`docs/runbooks/x.md` → `docs/_archive/runbooks/x.md`).
- **Valor:** histórico e rastreabilidade (por que algo foi decidido, o que se observou na época).

## Regras de leitura

1. O conteúdo é **histórico**. Status, vereditos ("GO", "NO-GO", "concluído", "passou"), contagens de testes e listas de pendências refletem a data de cada arquivo, não o estado atual.
2. Nenhum arquivo daqui autoriza `db push`, deploy, execução de runbook, exclusão ou teste com dados reais.
3. Links relativos dentro destes arquivos podem estar quebrados (apontam para o local antigo). Não são corrigidos.
4. Estado vigente: [`docs/STATUS.md`](../STATUS.md). Índice dos documentos ativos e motivo de cada arquivamento: [`docs/README.md`](../README.md).

## Como arquivar outro documento

Mova com `mv` (ou `git mv`) para o caminho espelhado aqui dentro, procure referências ao nome do arquivo no repositório inteiro antes de mover (testes e scripts em `web/tests/`, `web/scripts/` e `.github/` não podem perder o arquivo) e registre o motivo no inventário de `docs/README.md`.
