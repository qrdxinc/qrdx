// The store packages, written to release/ (gitignored). Run through
// `bun run package`, which builds dist/ and dist-firefox/ and lints the
// Firefox build first:
//
//   qrdx-chrome-<v>.zip          Chrome Web Store (Brave installs from it too)
//   qrdx-edge-<v>.zip            Microsoft Edge Add-ons
//   qrdx-opera-<v>.zip           Opera add-ons
//   qrdx-firefox-<v>.zip         Firefox Add-ons (AMO)
//   qrdx-firefox-source-<v>.zip  the source AMO asks for, since the JS is bundled and minified
//
// The Chrome, Edge and Opera packages are the same dist/. Every file gets the
// same date and the list is sorted, so the same files make the same zip.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const root = join(import.meta.dirname, "..");
const repo = join(root, "../..");
const release = join(root, "release");

/** What the Firefox source package holds of the monorepo. */
const SOURCE_FOLDERS = [
  "packages/qrdx",
  "packages/typescript-config",
  "plugins/chrome",
];
const SOURCE_ROOT_FILES = ["bunfig.toml"];

const FILE_TIME = new Date("2026-01-01T00:00:00Z");

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const { version } = readJson(join(root, "package.json"));
const manifestVersion = readJson(join(root, "public/manifest.json")).version;
if (manifestVersion !== version) {
  throw new Error(
    `public/manifest.json is ${manifestVersion}, package.json is ${version}`
  );
}
for (const folder of ["dist", "dist-firefox"]) {
  const built = readJson(join(root, folder, "manifest.json")).version;
  if (built !== version) {
    throw new Error(`${folder} is ${built}, not ${version}: build it first`);
  }
}

function filesIn(dir, prefix = "") {
  return readdirSync(join(dir, prefix), { withFileTypes: true })
    .flatMap((entry) => {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      return entry.isDirectory() ? filesIn(dir, path) : [path];
    })
    .sort();
}

/** Zips `dir`'s files (no folder entries, no extra attributes) into `out`. */
function zip(dir, out) {
  const stage = mkdtempSync(join(tmpdir(), "qrdx-zip-"));
  try {
    cpSync(dir, stage, { recursive: true });
    const files = filesIn(stage);
    for (const file of files)
      utimesSync(join(stage, file), FILE_TIME, FILE_TIME);
    execFileSync("zip", ["-X", "-D", "-q", "-9", out, "-@"], {
      cwd: stage,
      input: files.join("\n"),
      // zip stores local times: the same zone everywhere.
      env: { ...process.env, TZ: "UTC" },
    });
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

/**
 * The monorepo trimmed to what the Firefox build needs: the engine, the
 * shared TypeScript config and the extension (tracked and new files, as in
 * the working tree), a root package.json with only those workspaces, the
 * lockfile pruned to them and AMO-SOURCE.md as its README.
 */
function sourceTree(dir) {
  const files = execFileSync(
    "git",
    [
      "ls-files",
      "-z",
      "--cached",
      "--others",
      "--exclude-standard",
      "--",
      ...SOURCE_FOLDERS,
      ...SOURCE_ROOT_FILES,
    ],
    { cwd: repo, encoding: "utf8" }
  )
    .split("\0")
    .filter((file) => file && existsSync(join(repo, file)));
  for (const file of files) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    cpSync(join(repo, file), join(dir, file));
  }

  const monorepo = readJson(join(repo, "package.json"));
  const sourcePackage = {
    name: "qrdx-extension-source",
    private: true,
    type: "module",
    packageManager: monorepo.packageManager,
    engines: monorepo.engines,
    workspaces: SOURCE_FOLDERS,
    overrides: monorepo.overrides,
    trustedDependencies: monorepo.trustedDependencies,
  };
  writeFileSync(
    join(dir, "package.json"),
    `${JSON.stringify(sourcePackage, null, 2)}\n`
  );
  cpSync(join(repo, "bun.lock"), join(dir, "bun.lock"));
  // Drops the other workspaces from the lockfile; every version stays as locked.
  execFileSync("bun", ["install", "--lockfile-only"], {
    cwd: dir,
    stdio: ["ignore", "ignore", "inherit"],
  });
  cpSync(join(root, "AMO-SOURCE.md"), join(dir, "README.md"));
}

rmSync(release, { recursive: true, force: true });
mkdirSync(release);

const packages = [
  [`qrdx-chrome-${version}.zip`, join(root, "dist")],
  [`qrdx-edge-${version}.zip`, join(root, "dist")],
  [`qrdx-opera-${version}.zip`, join(root, "dist")],
  [`qrdx-firefox-${version}.zip`, join(root, "dist-firefox")],
];
for (const [name, dir] of packages) zip(dir, join(release, name));

const source = mkdtempSync(join(tmpdir(), "qrdx-firefox-source-"));
try {
  sourceTree(source);
  zip(source, join(release, `qrdx-firefox-source-${version}.zip`));
} finally {
  rmSync(source, { recursive: true, force: true });
}

for (const name of readdirSync(release).sort()) {
  const bytes = readFileSync(join(release, name));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  console.log(`${sha256}  release/${name} (${bytes.length} bytes)`);
}
