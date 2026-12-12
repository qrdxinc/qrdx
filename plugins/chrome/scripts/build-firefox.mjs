// The Firefox build: dist/ (run `tsup` first) copied to dist-firefox/ with
// the manifest from firefoxManifest(). The bundled JavaScript is the same file
// in every browser.
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { firefoxManifest } from "./manifests.mjs";

const root = join(import.meta.dirname, "..");
const dist = join(root, "dist");
const out = join(root, "dist-firefox");

const manifest = JSON.parse(readFileSync(join(dist, "manifest.json"), "utf8"));

rmSync(out, { recursive: true, force: true });
cpSync(dist, out, { recursive: true });
writeFileSync(
  join(out, "manifest.json"),
  `${JSON.stringify(firefoxManifest(manifest), null, 2)}\n`
);
console.log("Wrote dist-firefox/ (Firefox)");
