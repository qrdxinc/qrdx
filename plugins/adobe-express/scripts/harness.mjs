#!/usr/bin/env node
// Builds the local harness (harness/) into harness-dist/ and serves it on
// http://127.0.0.1:5242 until you stop it (Ctrl+C). The harness runs the
// panel in a plain browser tab with a mock of Adobe Express; it never goes
// into dist/ or the package Adobe Express loads.
//
//   node scripts/harness.mjs              build and serve
//   node scripts/harness.mjs --build      build only
//   node scripts/harness.mjs --port 5300  another port

import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "harness-dist");
const require = createRequire(import.meta.url);

await rm(out, { force: true, recursive: true });
await mkdir(out, { recursive: true });
await build({
  absWorkingDir: root,
  bundle: true,
  define: { "process.env.NODE_ENV": JSON.stringify("development") },
  entryPoints: { harness: "harness/main.tsx" },
  format: "esm",
  jsx: "automatic",
  logLevel: "warning",
  outdir: out,
  platform: "browser",
  sourcemap: "inline",
  target: ["chrome110", "edge110", "firefox110", "safari16"],
});
// The panel's styles and the harness's own, in that order
const [panelCss, harnessCss] = await Promise.all([
  readFile(join(out, "harness.css"), "utf8"),
  readFile(join(root, "harness/harness.css"), "utf8"),
]);
await Promise.all([
  writeFile(join(out, "harness.css"), `${panelCss}\n${harnessCss}`),
  copyFile(join(root, "harness/index.html"), join(out, "index.html")),
  copyFile(join(root, "assets/logo.png"), join(out, "logo.png")),
  copyFile(
    require.resolve("zxing-wasm/reader/zxing_reader.wasm"),
    join(out, "zxing_reader.wasm")
  ),
]);
console.log(`Built the harness into ${out}`);

if (!process.argv.includes("--build")) {
  const portFlag = process.argv.indexOf("--port");
  const port = portFlag === -1 ? 5242 : Number(process.argv[portFlag + 1]);
  const types = {
    ".css": "text/css",
    ".html": "text/html",
    ".js": "text/javascript",
    ".png": "image/png",
    ".wasm": "application/wasm",
  };
  createServer(async (request, response) => {
    const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
    const file = normalize(
      join(out, pathname === "/" ? "index.html" : pathname)
    );
    // Only files inside the build folder
    if (!file.startsWith(out + sep)) {
      response.writeHead(403).end();
      return;
    }
    try {
      const body = await readFile(file);
      response
        .writeHead(200, {
          "Content-Type": types[extname(file)] ?? "application/octet-stream",
        })
        .end(body);
    } catch {
      response.writeHead(404).end("Not found");
    }
  }).listen(port, "127.0.0.1", () => {
    console.log(
      `The harness is on http://127.0.0.1:${port}/ (Ctrl+C stops it)`
    );
  });
}
