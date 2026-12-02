import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // `web/package.json` não declara "type": "module", então `scripts/*.js` é
    // CommonJS executado pelo Node: `require()` é o import correto ali. Só
    // essa regra muda e só para `.js`/`.cjs` de `scripts/` (ITER-004 AC4).
    files: ["scripts/**/*.js", "scripts/**/*.cjs"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
  {
    // ITER-004 AC11: `x as unknown as T` desliga a checagem de tipos sem deixar
    // rastro. Para dado externo use guarda de tipo/validação em runtime; para
    // argumento `jsonb` de RPC, `toRpcJson` (`src/lib/json.ts`). Exceção só com
    // `// eslint-disable-next-line no-restricted-syntax -- <motivo>` (o teste
    // `tests/unit/lint-no-unknown-cast.test.ts` exige o motivo).
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "TSAsExpression > TSAsExpression.expression[typeAnnotation.type='TSUnknownKeyword']",
          message: "Não use `as unknown as`: use tipo gerado, guarda de tipo ou toRpcJson (ITER-004 AC11).",
        },
        {
          selector: "TSTypeAssertion > TSTypeAssertion.expression[typeAnnotation.type='TSUnknownKeyword']",
          message: "Não use `<T><unknown>x`: use tipo gerado, guarda de tipo ou toRpcJson (ITER-004 AC11).",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
