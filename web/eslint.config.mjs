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
  {
    // ITER-005 AC10: nos arquivos migrados para o `Field` compartilhado, as regras
    // jsx-a11y escolhidas na especificação viram ERRO (no resto do projeto seguem
    // como aviso, herdadas do eslint-config-next). Lista fechada; o guardrail
    // tests/unit/guardrails/field-unico.test.ts confere que ela cobre os migrados.
    files: [
      "src/components/ui/Field.tsx",
      "src/components/ferramentas/IRACalculator.tsx",
      "src/components/ferramentas/ControlePesoTool.tsx",
      "src/components/ferramentas/IRISStagingModel.tsx",
      "src/components/lab/ManualExamForm.tsx",
      "src/components/lab/ReviewFields.tsx",
      "src/app/lab/pacientes/novo/PacienteForm.tsx",
      "src/app/lab/tutores/novo/TutorForm.tsx",
      "src/app/lab/perfil/ProfileForm.tsx",
      "src/app/lab/tutores/[[]id]/TutorPetActions.tsx",
    ],
    rules: {
      "jsx-a11y/label-has-associated-control": ["error", { assert: "either", depth: 3 }],
      "jsx-a11y/alt-text": "error",
      "jsx-a11y/aria-props": "error",
      "jsx-a11y/aria-proptypes": "error",
      "jsx-a11y/aria-unsupported-elements": "error",
      "jsx-a11y/role-has-required-aria-props": "error",
      "jsx-a11y/role-supports-aria-props": "error",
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
