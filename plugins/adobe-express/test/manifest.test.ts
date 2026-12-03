// The manifest passes Adobe's own validation (the same package Adobe's CLI
// checks it with), and a build has every file the manifest names.

import { execFile } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { AddOnManifest } from "@adobe/ccweb-add-on-manifest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));
const manifest = JSON.parse(
  readFileSync(join(root, "src/manifest.json"), "utf8")
);
const outdir = mkdtempSync(join(tmpdir(), "qrdx-adobe-express-"));

beforeAll(async () => {
  await promisify(execFile)(
    process.execPath,
    [join(root, "scripts/build.mjs"), "--outdir", outdir],
    { cwd: root }
  );
});

afterAll(() => rmSync(outdir, { force: true, recursive: true }));

describe("manifest", () => {
  it("passes Adobe's validation for a developer add-on", () => {
    const result = AddOnManifest.createManifest({
      manifest,
      additionalInfo: {
        sourceId: "qrdx-test",
        privileged: false,
        isDeveloperAddOn: true,
      },
    });
    expect(result.manifestValidationResult.errorDetails ?? []).toEqual([]);
    expect(result.manifestValidationResult.success).toBe(true);
    expect(result.manifest?.manifestVersion).toBe(2);
  });

  it("has one panel with a document sandbox, and no extra permissions", () => {
    expect(manifest.entryPoints).toEqual([
      {
        type: "panel",
        id: "panel1",
        main: "index.html",
        documentSandbox: "code.js",
        permissions: {
          sandbox: ["allow-popups", "allow-popups-to-escape-sandbox"],
        },
      },
    ]);
  });
});

describe("the build", () => {
  it("has every file the manifest and the panel's page name", () => {
    const [entry] = manifest.entryPoints;
    for (const file of [
      "manifest.json",
      entry.main,
      entry.documentSandbox,
      "ui/index.js",
      "ui/index.css",
      "logo.png",
    ]) {
      expect(existsSync(join(outdir, file)), file).toBe(true);
    }
    const page = readFileSync(join(outdir, entry.main), "utf8");
    for (const [, src] of page.matchAll(/(?:href|src)="([^"]+)"/g)) {
      expect(existsSync(join(outdir, src ?? "")), src).toBe(true);
    }
  });

  it("leaves Adobe's runtime modules out of the bundles", () => {
    const sandbox = readFileSync(join(outdir, "code.js"), "utf8");
    const imports = [...sandbox.matchAll(/from\s*"([^"]+)"/g)].map(
      ([, source]) => source
    );
    expect(imports.sort()).toEqual([
      "add-on-sdk-document-sandbox",
      "express-document-sdk",
    ]);
    const panel = readFileSync(join(outdir, "ui/index.js"), "utf8");
    expect(panel).toContain(
      "https://new.express.adobe.com/static/add-on-sdk/sdk.js"
    );
  });

  it("stays far under Adobe's 50 MB package limit", () => {
    const bytes = ["ui/index.js", "ui/index.css", "code.js", "logo.png"]
      .map((file) => statSync(join(outdir, file)).size)
      .reduce((sum, size) => sum + size, 0);
    expect(bytes).toBeLessThan(5 * 1024 * 1024);
  });
});
