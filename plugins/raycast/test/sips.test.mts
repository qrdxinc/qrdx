/**
 * The PNG drawing hands its temporary paths to sips as arguments, never
 * through a shell. The drawing tests need macOS (sips is part of it) and are
 * skipped elsewhere; the others run everywhere.
 */

import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { after, test } from "node:test";
import { sips, sipsArgs, sipsSync } from "../src/sips.ts";

// The name of a file a shell would create if it ran the `$(…)` below.
const SHELL_MARKER = "qrdx-sips-shell-ran";

// A folder name a shell would split at its spaces, whose quotes would end a
// quoted string early, and whose `$(…)` a shell would run.
const AWKWARD_NAME = `QRdx temp "quoted" it's $(touch ${SHELL_MARKER}) folder`;

const SVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#ffffff"/>
  <rect x="20" y="20" width="60" height="60" fill="#000000"/>
</svg>
`;

const onMac = process.platform === "darwin";
const root = mkdtempSync(join(tmpdir(), "qrdx-raycast-sips-"));
after(() => rmSync(root, { recursive: true, force: true }));

/** A folder named `AWKWARD_NAME` holding the test SVG. */
function awkwardFolder(name: string): { svg: string; png: string } {
  const dir = join(root, name, AWKWARD_NAME);
  mkdirSync(dir, { recursive: true });
  const svg = join(dir, "code with spaces.svg");
  writeFileSync(svg, SVG);
  return { svg, png: join(dir, "code with spaces.png") };
}

/** A PNG's width and height, read from its IHDR chunk. */
function pngSize(path: string): { width: number; height: number } {
  const bytes = readFileSync(path);
  assert.deepEqual(
    [...bytes.subarray(0, 8)],
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    "a PNG signature"
  );
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

test("each path is one argument, unchanged", () => {
  const { svg, png } = {
    svg: join(root, AWKWARD_NAME, "a b.svg"),
    png: join(root, AWKWARD_NAME, "a b.png"),
  };
  const args = sipsArgs(svg, png, 40, 30);
  assert.deepEqual(args, [
    "-s",
    "format",
    "png",
    svg,
    "--out",
    png,
    "--resampleHeightWidth",
    "30",
    "40",
  ]);
  assert.deepEqual(sipsArgs(svg, png, 64), [
    "-s",
    "format",
    "png",
    svg,
    "--out",
    png,
    "--resampleHeightWidth",
    "64",
    "64",
  ]);
});

test("draws a PNG from a temporary path with spaces, quotes and $(…)", {
  skip: !onMac && "sips is macOS only",
}, () => {
  const { svg, png } = awkwardFolder("sync");
  sipsSync(svg, png, 40, 30);
  assert.deepEqual(pngSize(png), { width: 40, height: 30 });
  assert.equal(
    existsSync(join(process.cwd(), SHELL_MARKER)),
    false,
    "no shell ran the $(…)"
  );
});

test("draws the same without blocking", {
  skip: !onMac && "sips is macOS only",
}, async () => {
  const { svg, png } = awkwardFolder("async");
  await sips(svg, png, 48);
  assert.deepEqual(pngSize(png), { width: 48, height: 48 });
  assert.equal(
    existsSync(join(process.cwd(), SHELL_MARKER)),
    false,
    "no shell ran the $(…)"
  );
});

test("only src/sips.ts starts processes", () => {
  const src = join(import.meta.dirname, "..", "src");
  const files = (readdirSync(src, { recursive: true }) as string[])
    .filter((file) => /\.(ts|tsx)$/.test(file))
    .map((file) => join(src, file));
  const starting = files.filter((file) =>
    /node:child_process|["']child_process["']/.test(readFileSync(file, "utf8"))
  );
  assert.deepEqual(
    starting.map((file) => relative(src, file)),
    ["sips.ts"]
  );
  const sipsSource = readFileSync(join(src, "sips.ts"), "utf8");
  assert.doesNotMatch(
    sipsSource,
    /\bexecSync\b|\bexec\(|shell:\s*true/,
    "sips.ts never uses a shell"
  );
});
