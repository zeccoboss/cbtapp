import js from "@eslint/js";
import globals from "globals";
import prettier from "eslint-config-prettier";

export default [
   { ignores: ["dist/"] },
   js.configs.recommended,
   {
      files: ["src/**/*.js"],
      languageOptions: {
         ecmaVersion: "latest",
         sourceType: "module",
         globals: globals.browser,
      },
      rules: {
         "no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
         eqeqeq: "error",
         "no-var": "error",
         "prefer-const": "error",
      },
   },
   prettier,
];