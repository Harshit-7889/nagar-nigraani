import globals from "globals";
import react from "eslint-plugin-react";

export default [
  {
    files: ["**/*.{js,jsx}"],
    languageOptions: { globals: globals.node, parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      "no-undef": "error", "no-redeclare": "error", "no-unreachable": "error",
      "no-duplicate-case": "error", "no-dupe-keys": "error", "no-const-assign": "error",
    },
  },
  {
    files: ["apps/web/src/**/*.{js,jsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { react },
    rules: { "react/jsx-no-undef": "error", "react/jsx-key": "error" },
  },
];
