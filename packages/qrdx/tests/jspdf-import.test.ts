// jspdf is an optional peer dependency that PDF export loads on demand
// (src/jspdf.ts). An app without it must still bundle: qrdx 0.0.66 to
// 0.0.68 failed every esbuild build of one ("Could not resolve "jspdf""),
// because the workspace has jspdf installed and the other bundle tests
// mark it external. Here each built entry an app's bundler reads is copied
// into a folder with no node_modules and bundled by esbuild (it comes with
// tsup, which builds the package) without jspdf, then with a jspdf of its
// own installed there, which the bundle must take in. The engine is built
// before the tests in CI and before pushing; without a dist these checks
// have nothing to say.

import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { copyFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

const dist = (file: string) =>
  fileURLToPath(new URL(`../dist/${file}`, import.meta.url));

/** The built entries that import jspdf on demand, as package.json maps them. */
const ENTRIES = ["index.mjs", "index.js", "core.mjs", "core.js"];

const folders: string[] = [];
afterAll(() => {
  for (const folder of folders) {
    rmSync(folder, { recursive: true, force: true });
  }
});

async function loadEsbuild(): Promise<typeof import("esbuild") | null> {
  try {
    const fromTsup = createRequire(
      createRequire(import.meta.url).resolve("tsup/package.json")
    );
    return await import(fromTsup.resolve("esbuild"));
  } catch {
    return null;
  }
}

/**
 * Bundles a copy of `entry` from a folder of its own, with every import
 * but jspdf left external (react, jsqr and the entry's own chunks are
 * beside the point), and jspdf installed there when `withJsPDF`.
 */
async function bundle(entry: string, withJsPDF: boolean) {
  const esbuild = await loadEsbuild();
  if (!esbuild) {
    return null;
  }
  const folder = mkdtempSync(join(tmpdir(), "qrdx-jspdf-"));
  folders.push(folder);
  const file = join(folder, entry);
  await copyFile(dist(entry), file);
  if (withJsPDF) {
    const jspdf = join(folder, "node_modules", "jspdf");
    mkdirSync(jspdf, { recursive: true });
    writeFileSync(
      join(jspdf, "package.json"),
      JSON.stringify({ name: "jspdf", version: "4.0.0", main: "index.js" })
    );
    writeFileSync(
      join(jspdf, "index.js"),
      'exports.jsPDF = function jsPDF() { return "stub jspdf in the bundle"; };'
    );
  }
  return esbuild.build({
    entryPoints: [file],
    absWorkingDir: folder,
    nodePaths: [],
    bundle: true,
    write: false,
    format: "esm",
    platform: "browser",
    logLevel: "silent",
    plugins: [
      {
        name: "only-jspdf",
        setup(build) {
          build.onResolve({ filter: /.*/ }, (args) =>
            args.path === "jspdf" || args.kind === "entry-point"
              ? undefined
              : { path: args.path, external: true }
          );
        },
      },
    ],
  });
}

describe("an app's bundle of qrdx, with and without jspdf", () => {
  it.each(ENTRIES)("%s bundles without jspdf installed", async (entry) => {
    if (!existsSync(dist(entry))) return;
    const result = await bundle(entry, false).catch(
      (error: { errors?: { text: string }[] }) => error
    );
    if (result === null) return;
    expect(
      "errors" in result ? result.errors?.map((error) => error.text) : [],
      "esbuild errors"
    ).toEqual([]);
    // jspdf is left to run time, where PDF export says how to install it
    const code =
      "outputFiles" in result ? (result.outputFiles?.[0]?.text ?? "") : "";
    expect(code).toMatch(/import\(\s*["']jspdf["']\s*\)/);
    expect(code).toContain('PDF export needs the optional "jspdf" package');
  });

  it.each(ENTRIES)("%s bundles jspdf when it is installed", async (entry) => {
    if (!existsSync(dist(entry))) return;
    const result = await bundle(entry, true);
    if (result === null) return;
    expect(result.errors).toEqual([]);
    const code = result.outputFiles?.[0]?.text ?? "";
    expect(code).toContain("stub jspdf in the bundle");
    expect(code).not.toMatch(/import\(\s*["']jspdf["']\s*\)/);
  });
});
