// One manifest, several browsers. public/manifest.json is the only manifest
// kept by hand: tsup copies it to dist/ as it is (Chrome, Edge, Brave, Opera),
// and firefoxManifest() derives the Firefox one from it.

/** The add-on's id on addons.mozilla.org. Permanent once submitted. */
export const FIREFOX_ADDON_ID = "extension@qrdx.dev";

/**
 * The oldest Firefox the extension runs in: 140 (an ESR) is the first with
 * the built-in data collection consent AMO requires for new add-ons
 * (`data_collection_permissions`). It also covers every API the extension
 * uses: action.openPopup (109), storage.session (115), URL.canParse (115)
 * and ClipboardItem (127).
 */
export const FIREFOX_MIN_VERSION = "140.0";

/** Keys only Chromium reads; Firefox warns about them. */
const CHROMIUM_ONLY_KEYS = ["minimum_chrome_version"];

/**
 * The Firefox manifest: the background service worker becomes a background
 * script (Firefox runs Manifest V3 backgrounds as event pages, not service
 * workers), with the add-on id, the minimum version and the data collection
 * declaration: none, since nothing leaves the browser.
 */
export function firefoxManifest(manifest) {
  const { background, ...rest } = manifest;
  for (const key of CHROMIUM_ONLY_KEYS) delete rest[key];
  if (!background?.service_worker) {
    throw new Error("manifest.json: expected background.service_worker");
  }
  return {
    ...rest,
    background: { scripts: [background.service_worker] },
    browser_specific_settings: {
      gecko: {
        id: FIREFOX_ADDON_ID,
        strict_min_version: FIREFOX_MIN_VERSION,
        data_collection_permissions: { required: ["none"] },
      },
    },
  };
}
