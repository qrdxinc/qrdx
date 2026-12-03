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
    include: ["test/**/*.test.ts"],
    // The scan checks rasterize and decode hundreds of codes.
    testTimeout: 120_000,
  },
});
