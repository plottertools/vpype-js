import tsParser from "@typescript-eslint/parser";
import tsPlugin from "@typescript-eslint/eslint-plugin";

export default [
  {
    files: ["src/**/*.ts", "tests/**/*.ts"],
    languageOptions: {
      parser: tsParser,
      parserOptions: { sourceType: "module" },
    },
    plugins: { "@typescript-eslint": tsPlugin },
    rules: {
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    // Core library must stay browser-compatible: no Node builtins outside src/cli.
    files: ["src/**/*.ts"],
    ignores: ["src/cli/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: ["fs", "path", "os", "child_process", "url", "util"].map((name) => ({
            name,
            message: "Core library must not depend on Node builtins (browser compatibility).",
          })),
          patterns: [
            {
              group: ["node:*"],
              message: "Core library must not depend on Node builtins (browser compatibility).",
            },
          ],
        },
      ],
    },
  },
];
