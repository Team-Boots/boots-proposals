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
  // Typed rules scoped to server-side code where unawaited promises and
  // misused promise returns are the Sentry-class bugs we keep finding
  // (e.g. /api/auth/signup `await request.json()` without try/catch).
  // Component-level violations exist but ship as a separate sweep.
  {
    files: ["app/api/**/*.ts", "lib/**/*.ts"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": ["error", {
        checksVoidReturn: { attributes: false },
      }],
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