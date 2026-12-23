import tseslint from "typescript-eslint";
export default [
  { ignores: ["dist/**", ".angular/**", "node_modules/**", "test-results/**"] },
  ...tseslint.configs.recommended,
  {
    files: ["**/*.ts"],
    rules: { "@typescript-eslint/no-non-null-assertion": "error" }
  }
];
