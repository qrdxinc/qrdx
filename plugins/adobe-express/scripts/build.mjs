#!/usr/bin/env node
// Builds the add-on into dist/, the layout Adobe Express loads
// (https://developer.adobe.com/express/add-ons/docs/references/manifest/):
//
//   dist/manifest.json   the add-on's manifest
//   dist/index.html      the panel (manifest entryPoints[0].main)
//   dist/ui/index.js     the panel's script, and ui/index.css its styles
//   dist/code.js         the document sandbox (entryPoints[0].documentSandbox)
//   dist/logo.png        QRdx's logo, for saved themes that show it
//
// Adobe Express serves the panel's SDK from its own URL and provides the
// sandbox's two modules at runtime, so all three stay out of the bundles.
// `bun run start` and `bun run package` run this through Adobe's CLI.
// `--outdir <dir>` builds somewhere else (test/manifest.test.ts does).

import { copyFile, mkdir, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outdirFlag = process.argv.indexOf("--outdir");
const dist =
  outdirFlag === -1
    ? join(root, "dist")
    : resolve(process.argv[outdirFlag + 1] ?? "dist");
const production = process.env.NODE_ENV !== "development";

await rm(dist, { force: true, recursive: true });
await mkdir(dist, { recursive: true });

await build({
  absWorkingDir: root,
  bundle: true,
  entryPoints: { "ui/index": "src/ui/main.tsx" },
  external: ["https://new.express.adobe.com/static/add-on-sdk/sdk.js"],
  format: "esm",
  jsx: "automatic",
  legalComments: "linked",
  logLevel: "warning",
  minify: production,
  outdir: dist,
  platform: "browser",
  sourcemap: production ? false : "inline",
  target: ["chrome110", "edge110", "firefox110", "safari16"],
  define: {
    "process.env.NODE_ENV": JSON.stringify(
      production ? "production" : "development"
    ),
  },
});

await build({
  absWorkingDir: root,
  bundle: true,
  entryPoints: { code: "src/sandbox/code.ts" },
  external: ["add-on-sdk-document-sandbox", "express-document-sdk"],
  format: "esm",
  logLevel: "warning",
  minify: production,
  outdir: dist,
  platform: "neutral",
  sourcemap: production ? false : "inline",
  target: "es2020",
});

await Promise.all([
  copyFile(join(root, "src/manifest.json"), join(dist, "manifest.json")),
  copyFile(join(root, "src/index.html"), join(dist, "index.html")),
  copyFile(join(root, "assets/logo.png"), join(dist, "logo.png")),
]);

console.log(`Built the add-on into ${dist}`);
