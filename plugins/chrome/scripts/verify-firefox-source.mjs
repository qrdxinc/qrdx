// Does the source package rebuild the store packages? What an AMO (or Opera)
// reviewer does, in an empty temporary folder: unzip the source, install from
// its lockfile, build the engine and the extension, then compare every file
// with the Firefox zip, and dist/ with the Chromium one (Chrome, Edge and
// Opera share it). Run after `bun run package`; needs the network (or Bun's
// cache) for the install.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const { version } = JSON.parse(
  readFileSync(join(root, "package.json"), "utf8")
);
const release = join(root, "release");
const sourceZip = join(release, `qrdx-firefox-source-${version}.zip`);
const firefoxZip = join(release, `qrdx-firefox-${version}.zip`);
const chromiumZip = join(release, `qrdx-opera-${version}.zip`);

const work = mkdtempSync(join(tmpdir(), "qrdx-amo-review-"));
const run = (command, args, cwd) =>
  execFileSync(command, args, { cwd, stdio: "inherit" });

try {
  const source = join(work, "source");
  const firefox = join(work, "firefox");
  const chromium = join(work, "chromium");
  run("unzip", ["-q", sourceZip, "-d", source], work);
  run("unzip", ["-q", firefoxZip, "-d", firefox], work);
  run("unzip", ["-q", chromiumZip, "-d", chromium], work);
  run("bun", ["install", "--frozen-lockfile"], source);
  run("bun", ["run", "--filter", "qrdx", "build:inplace"], source);
  run(
    "bun",
    ["run", "--filter", "@qrdx/chrome-extension", "build:firefox"],
    source
  );
  // diff exits 1 on any difference, which fails this script.
  run(
    "diff",
    ["-r", join(source, "plugins/chrome/dist-firefox"), firefox],
    work
  );
  run("diff", ["-r", join(source, "plugins/chrome/dist"), chromium], work);
  console.log(
    `The source package rebuilds the ${version} Firefox and Chromium packages byte for byte.`
  );
} finally {
  rmSync(work, { recursive: true, force: true });
}
