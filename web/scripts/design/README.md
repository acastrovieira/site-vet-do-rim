# Scripts de design (manutenção de marca)

Scripts de uso manual para gerar ícones, favicons e versões vetoriais do logo. **Não** fazem parte do build, do CI nem do `check:predeploy`, e nenhum está em `package.json`. Foram movidos de `web/scripts/` para cá na ITER-006 (AC14) e continuam cobertos pelo `npm run lint` (`eslint src/ scripts/ tests/`) e pelo guardrail `tests/unit/guardrails/scripts-workflows-e2e.test.ts` ("asset maintenance scripts fail closed").

| Script | O que faz |
|---|---|
| `generate-assets-from-symbol.mjs` | Favicons e ícones PWA a partir do símbolo |
| `generate-favicon.mjs` | Favicon ICO multi-tamanho e PNGs a partir de `public/logo.png` |
| `generate-icons.js` | PNGs de ícone a partir de `public/logo.svg` (mantém o `favicon.ico` existente) |
| `remove-bg.mjs` | Remove o fundo de PNGs do logo |
| `test-two-color.mjs` | Inspeção de cores de um PNG do logo |
| `update-logo-component.mjs` | Reescreve o SVG inline de `src/components/ui/VetDoRimLogo.tsx` |
| `vectorize.mjs`, `vectorize-all.mjs` | Vetorização dos PNGs do logo |

## Antes de rodar

- **Os insumos não estão no repositório.** Os PNG/SVG originais do logo (`public/logo/5.png`, `Monocromática - …`) saíram do HEAD na ITER-006 (D4); o dono guarda a cópia fora do repositório. Os scripts que os leem só funcionam depois de copiar os originais de volta para `web/public/logo/` localmente (sem versionar). Alguns nomes citados em `vectorize-all.mjs` (`Monocromática - Azul-Marinho.png`, `Monocromática - Branca (2).png`, `Logotipo.png`, `logo orig.png`) nunca estiveram no repositório.
- **`vectorize.mjs` e `vectorize-all.mjs` precisam de `potrace`**, que **não** está declarado em `package.json` nem no lock: instale-o à parte, só para a execução local, sem versionar a mudança.
- **`sharp`** é usada por esses scripts e está em `dependencies` (também atende o `next/image`; D5 da ITER-006 a mantém).
- A raiz é calculada como `web/` (`path.join(__dirname, '..', '..')`; em `generate-icons.js`, `../../public`): rode da pasta `web/`, por exemplo `node scripts/design/generate-icons.js`. Vários scripts **escrevem** em `web/public/` e em `web/src/`; confira o diff antes de versionar qualquer saída.
