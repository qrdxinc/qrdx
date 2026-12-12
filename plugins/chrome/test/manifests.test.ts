// The Firefox manifest is derived from the one in public/ (scripts/manifests.mjs).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  FIREFOX_ADDON_ID,
  FIREFOX_MIN_VERSION,
  firefoxManifest,
} from "../scripts/manifests.mjs";

const root = join(import.meta.dirname, "..");
const readJson = (path: string) =>
  JSON.parse(readFileSync(join(root, path), "utf8"));
const chromium = readJson("public/manifest.json");

test("the manifest and package.json carry the same version", () => {
  assert.equal(chromium.version, readJson("package.json").version);
});

test("Firefox runs the same background file as a background script", () => {
  const firefox = firefoxManifest(chromium);
  assert.deepEqual(firefox.background, {
    scripts: [chromium.background.service_worker],
  });
  assert.equal("minimum_chrome_version" in firefox, false);
});

test("Firefox gets the add-on id, its minimum version and no data collection", () => {
  assert.deepEqual(firefoxManifest(chromium).browser_specific_settings, {
    gecko: {
      id: FIREFOX_ADDON_ID,
      strict_min_version: FIREFOX_MIN_VERSION,
      data_collection_permissions: { required: ["none"] },
    },
  });
  assert.equal(FIREFOX_ADDON_ID, "extension@qrdx.dev");
});

test("everything else is the Chromium manifest's, permissions included", () => {
  const {
    background: _background,
    browser_specific_settings: _settings,
    ...firefox
  } = firefoxManifest(chromium);
  const {
    background: _chromiumBackground,
    minimum_chrome_version: _minimum,
    ...rest
  } = chromium;
  assert.deepEqual(firefox, rest);
  assert.deepEqual(firefox.permissions, [
    "activeTab",
    "contextMenus",
    "storage",
  ]);
  assert.equal("host_permissions" in firefox, false);
  assert.equal("content_scripts" in firefox, false);
});

test("leaves the manifest it was given alone", () => {
  const copy = structuredClone(chromium);
  firefoxManifest(copy);
  assert.deepEqual(copy, chromium);
});
