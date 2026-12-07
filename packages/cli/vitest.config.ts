import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // Vitest keeps its module cache in node_modules/.vitest-cache at the
    // workspace root, shared by every package by default. The pre-push hook
    // runs several packages' tests at once and they cleared it under each
    // other (ENOTEMPTY), so each package keeps its own.
    fsModuleCachePath: `${import.meta.dirname}/node_modules/.vitest-cache`,
    include: ["tests/**/*.test.ts"],
    // The output tests encode, decode and scan full-size images, and cli.test.ts
    // spawns the built CLI; on a busy CI runner either can pass vitest's 5 s
    // default (a BMP frame test took 5.8 s on 7 Dec 2026, a --version spawn
    // timed out on 24 Nov). 30 s, as the engine and the app use.
    testTimeout: 30_000,
    globalSetup: "./vitest.setup.ts",
    coverage: {
      include: ["src/**/*.ts"],
      exclude: ["src/lib/codegen.ts"],
    },
  },
});
