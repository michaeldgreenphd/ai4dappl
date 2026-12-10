import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "node_modules/**",
    "next-env.d.ts",
    "src/api/schema.d.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
  {
    rules: {
      // Every request to the backend goes through src/api/client.ts.
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression[callee.name='fetch'] > Literal[value=/^\\/api\\//]",
          message: "Call the backend through the typed client in src/api/client.ts.",
        },
      ],
    },
  },
]);
