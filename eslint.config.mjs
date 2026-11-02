import js from "@eslint/js";
import tsPlugin from "@typescript-eslint/eslint-plugin";
import perfectionist from "eslint-plugin-perfectionist";
import sonarjs from "eslint-plugin-sonarjs";
import globals from "globals";
import noVisibleLiterals from "./eslint-rules/no-visible-literals.cjs";

const notepalace = {
  rules: {
    "no-visible-literals": noVisibleLiterals,
  },
};

const productionFiles = [
  "src/**/*.ts",
  "src/**/*.tsx",
  "main.ts",
  "main.dev.ts",
];
const typeScriptFiles = ["**/*.ts", "**/*.tsx"];

const layerViolation = {
  patterns: [
    {
      group: ["src/gui/*", "src/gui/**"],
      message: "Layer rule: services and entities never import the gui layer.",
    },
  ],
};

export default [
  {
    ignores: [
      "node_modules/",
      "coverage/",
      "dist/",
      "main.js",
      "docs/**",
      "tests/.cache/**",
      "tests/gallery/build/**",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  js.configs.recommended,
  ...tsPlugin.configs["flat/recommended"].map((config) => ({
    ...config,
    files: typeScriptFiles,
  })),
  {
    files: typeScriptFiles,
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  ...tsPlugin.configs["flat/strict-type-checked"].map((config) => ({
    ...config,
    files: productionFiles,
  })),
  {
    files: productionFiles,
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    plugins: {
      perfectionist,
      sonarjs,
      notepalace,
    },
    rules: {
      ...sonarjs.configs.recommended.rules,
      "notepalace/no-visible-literals": "error",
      complexity: ["error", 12],
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { fixStyle: "separate-type-imports" },
      ],
      "max-depth": ["error", 2],
      "max-nested-callbacks": ["error", 3],
      "max-lines": [
        "error",
        { max: 300, skipBlankLines: true, skipComments: true },
      ],
      "max-lines-per-function": [
        "error",
        { max: 60, skipBlankLines: true, skipComments: true },
      ],
      "max-params": ["error", 5],
      "max-statements": ["error", 40],
      "@typescript-eslint/no-confusing-void-expression": [
        "error",
        { ignoreArrowShorthand: true },
      ],
      "no-console": "error",
      "perfectionist/sort-interfaces": "error",
      "perfectionist/sort-jsx-props": "error",
      "@typescript-eslint/restrict-template-expressions": [
        "error",
        { allowNumber: true },
      ],
      "sonarjs/cognitive-complexity": ["error", 15],
      "sonarjs/no-collapsible-if": "error",
      "sonarjs/no-identical-functions": "error",
      "sonarjs/no-nested-conditional": "error",
      "@typescript-eslint/await-thenable": "off",
    },
  },
  {
    files: [...productionFiles, "tests/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/prefer-nullish-coalescing": "error",
      "@typescript-eslint/prefer-optional-chain": "error",
      "object-shorthand": "error",
      "prefer-arrow-callback": "error",
      "prefer-object-spread": "error",
      "prefer-template": "error",
    },
  },
  {
    files: ["src/services/logger.ts"],
    rules: {
      "no-console": "off",
    },
  },
  {
    files: ["src/i18n/**"],
    rules: {
      "max-lines": "off",
      "notepalace/no-visible-literals": "off",
    },
  },
  {
    files: ["src/services/notes/decision-table.ts"],
    rules: {
      "max-lines": "off",
    },
  },
  {
    files: ["src/entities/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", layerViolation],
    },
  },
  {
    files: ["src/services/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...layerViolation.patterns,
            {
              group: ["react", "react-dom"],
              message: "Layer rule: services never import React.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["tests/**/*", "jest.config.ts", "rollup.config.js"],
    languageOptions: {
      globals: {
        ...globals.jest,
        ...globals.node,
      },
    },
  },
  {
    files: [
      "tests/components/**/*",
      "tests/e2e/**/*",
      "tests/gallery/**/*",
      "tests/server/**/*",
      "playwright.config.ts",
      "playwright.e2e.config.ts",
    ],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
];
