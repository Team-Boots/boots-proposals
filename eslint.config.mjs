import { defineConfig } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", {
        argsIgnorePattern: "^_",
        varsIgnorePattern: "^_",
        destructuredArrayIgnorePattern: "^_",
      }],
      "react-hooks/set-state-in-effect": "off",
    },
  },
  {
    ignores: [
// Boots Custom Ignores:
    ".claude/**",
    "worker/dist/**",
    "worker/node_modules/**",
    "playwright-report/**",
    "test-results/**",
    ".remember/**",
    "lib/database.types.ts",
    ],
  },
]);

export default eslintConfig;