import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const fake = (name: string) =>
  fileURLToPath(new URL(`./test/fakes/${name}.ts`, import.meta.url));

export default defineConfig({
  resolve: {
    // The document sandbox's modules exist only inside Adobe Express; the
    // tests run src/sandbox against fakes of them.
    alias: {
      "add-on-sdk-document-sandbox": fake("add-on-sdk-document-sandbox"),
      "express-document-sdk": fake("express-document-sdk"),
    },
  },
  test: {
    environment: "node",
    // Vitest keeps its module cache in node_modules/.vitest-cache at the
    // workspace root, shared by every package by default. The pre-push hook
    // runs several packages' tests at once and they cleared it under each
    // other (ENOTEMPTY), so each package keeps its own.
    fsModuleCachePath: `${import.meta.dirname}/node_modules/.vitest-cache`,
    include: ["test/**/*.test.ts"],
    // The scan checks rasterize and decode hundreds of codes.
    testTimeout: 120_000,
  },
});
