import { defineConfig } from "tsup";

// ESM and CJS with types for both. Two entries, the client and the webhook
// check on its own (for an edge handler that only checks deliveries), with
// their shared code in one chunk so `instanceof QrdxError` holds across them.
export default defineConfig({
  entry: ["src/index.ts", "src/webhooks.ts"],
  format: ["esm", "cjs"],
  outDir: "dist",
  dts: true,
  clean: true,
  sourcemap: true,
  splitting: true,
  treeshake: true,
  target: "es2022",
});
