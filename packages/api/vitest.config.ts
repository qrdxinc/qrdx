import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    testTimeout: 30_000,
    // Each package keeps its own module cache: the pre-push hook runs several
    // packages' tests at once, and a shared cache was cleared under them.
    fsModuleCachePath: `${import.meta.dirname}/node_modules/.vitest-cache`,
    include: ["tests/**/*.test.ts"],
    typecheck: {
      enabled: true,
      include: ["tests/**/*.test-d.ts"],
      tsconfig: "./tsconfig.json",
    },
  },
});
