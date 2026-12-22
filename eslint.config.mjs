import js from "@eslint/js";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "frontend/dist/**",
      "frontend/src/api/schema.d.ts",
      "test-results/**",
      "playwright-report/**",
      "course/**",
      "community_contributions/**",
      ".venv/**",
      ".playwright-mcp/**",
      "docs/mockups/**",
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  jsxA11y.flatConfigs.recommended,
  {
    files: ["frontend/src/**/*.{ts,tsx}", "e2e/**/*.ts", "*.ts", "frontend/*.ts"],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: { complexity: ["error", 15] },
  },
  {
    files: [".claude/hooks/*.mjs", "scripts/*.mjs"],
    languageOptions: { globals: { ...globals.node, Response: "readonly" } },
    rules: { complexity: ["error", 15] },
  },
);
