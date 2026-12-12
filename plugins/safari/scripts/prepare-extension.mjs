#!/usr/bin/env node
// Fills plugins/safari/extension/ (gitignored) with the web extension the Xcode
// project bundles: the Chrome extension's build (plugins/chrome/dist) with a
// manifest generated from plugins/chrome/public/manifest.json for Safari.
// Run the Chrome build first; scripts/build.sh does both:
//
//   node plugins/safari/scripts/prepare-extension.mjs            warn on a version mismatch
//   node plugins/safari/scripts/prepare-extension.mjs --release  fail on it (scripts/archive.sh)
//
// Nothing here is hand-kept: change the extension in plugins/chrome and run it
// again.
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const safari = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = join(safari, "..", "..");
const chromeDist = join(root, "plugins", "chrome", "dist");
const chromeManifest = join(
  root,
  "plugins",
  "chrome",
  "public",
  "manifest.json"
);
const logo = join(root, "apps", "app", "public", "logo.png");
const out = join(safari, "extension");
const projectFile = join(safari, "QRdx", "QRdx.xcodeproj", "project.xcproj");

// The popup calls URL.canParse (Safari 17); storage.session needs 16.4.
const SAFARI_MIN_VERSION = "17.0";
// Safari Settings → Extensions shows the extension's icon; these keep it sharp
// on Retina screens. Drawn from the logo with sips, which every Mac has.
const LARGE_ICON_SIZES = [256, 512];

function fail(message) {
  console.error(`prepare-extension: ${message}`);
  process.exit(1);
}

function safariManifest(manifest) {
  const {
    minimum_chrome_version: _chromeOnly,
    browser_specific_settings: _other,
    ...rest
  } = manifest;
  const icons = { ...rest.icons };
  for (const size of LARGE_ICON_SIZES) {
    icons[String(size)] = `icons/icon-${size}.png`;
  }
  return {
    ...rest,
    icons,
    browser_specific_settings: {
      safari: { strict_min_version: SAFARI_MIN_VERSION },
    },
  };
}

/** Every file the manifest points at, so a missing one fails here, not in Safari. */
function referencedFiles(manifest) {
  return [
    ...Object.values(manifest.icons ?? {}),
    ...Object.values(manifest.action?.default_icon ?? {}),
    manifest.action?.default_popup,
    manifest.background?.service_worker,
  ].filter(Boolean);
}

if (!existsSync(join(chromeDist, "popup.js"))) {
  fail(
    "plugins/chrome/dist has no popup.js. Build the Chrome extension first: bun run --filter @qrdx/chrome-extension build"
  );
}

const manifest = safariManifest(
  JSON.parse(readFileSync(chromeManifest, "utf8"))
);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(chromeDist, out, {
  recursive: true,
  filter: (source) => source !== join(chromeDist, "manifest.json"),
});
for (const size of LARGE_ICON_SIZES) {
  execFileSync(
    "sips",
    [
      "-z",
      String(size),
      String(size),
      logo,
      "--out",
      join(out, "icons", `icon-${size}.png`),
    ],
    { stdio: "ignore" }
  );
}
writeFileSync(
  join(out, "manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`
);

const missing = referencedFiles(manifest).filter(
  (file) => !existsSync(join(out, file))
);
if (missing.length > 0) {
  fail(`the manifest points at files that aren't there: ${missing.join(", ")}`);
}

// The Xcode project lists each top-level file of extension/ (Safari reads them
// from the root of the extension's Resources), so a file the Chrome build adds
// must be added to the project too.
const project = readFileSync(projectFile, "utf8");
const listed = new Set(
  [...project.matchAll(/"\.\.\/\.\.\/extension\/([^"]+)"/g)].map(
    (match) => match[1]
  )
);
const unlisted = readdirSync(out).filter((name) => !listed.has(name));
const gone = [...listed].filter((name) => !existsSync(join(out, name)));
if (unlisted.length > 0 || gone.length > 0) {
  fail(
    `QRdx.xcodeproj and extension/ disagree. Not in the project: ${unlisted.join(", ") || "none"}. In the project but not built: ${gone.join(", ") || "none"}. Update the "Resources" group in ${projectFile}.`
  );
}

// The app's version (MARKETING_VERSION) should match the extension's.
const appVersions = new Set(
  [...project.matchAll(/"MARKETING_VERSION": "([^"]+)"/g)].map(
    (match) => match[1]
  )
);
if (appVersions.size !== 1 || !appVersions.has(manifest.version)) {
  const message = `the app's MARKETING_VERSION (${[...appVersions].join(", ")}) doesn't match the extension's manifest version (${manifest.version}).`;
  if (process.argv.includes("--release")) fail(message);
  console.warn(`prepare-extension: WARNING: ${message}`);
}

console.log(
  `prepare-extension: wrote plugins/safari/extension (version ${manifest.version}, Safari ${SAFARI_MIN_VERSION}+)`
);
