# QRdx browser extension

A Manifest V3 extension that shows a styled QR code for the current tab, any link, image or selected text. It is built with the [`qrdx`](../../packages/qrdx) library and runs entirely in the browser. One source builds it for Chrome, Microsoft Edge, Brave, Opera and Firefox, and for Safari on a Mac, where it comes inside a small Mac app ([`plugins/safari`](../safari/README.md)).

- Popup: QR code for the current tab's URL (editable), 12 style presets taken from the QRdx playground, foreground and background colors, export size (256 to 2048 px).
- Actions: Download PNG, Download SVG, Copy image (PNG), Open in QRdx (opens the qrdx.dev playground with the code's web address filled in).
- Context menu: "QR code for this link", "QR code for this image" (encodes the image address) and "QR code for selected text" open the popup with that value.
- Remembers the last style and size (`storage.local`), follows the system light or dark theme, keyboard and screen-reader friendly.
- Warns when content is too long for a QR code, when colors have low contrast, and when a code is light on dark (phone cameras read these; some older scanner apps don't).

## Install

**Chrome and Brave:** get it from the [Chrome Web Store](https://chromewebstore.google.com/detail/bpepiomjdoicpmbihlohodghdglkhicc). Click **Add to Chrome** (Brave shows **Add to Brave**), then pin QRdx from the puzzle-piece menu. It's free and needs no account.

**Microsoft Edge and Opera:** QRdx isn't in their own stores yet. Open the same [Chrome Web Store listing](https://chromewebstore.google.com/detail/bpepiomjdoicpmbihlohodghdglkhicc): Edge shows **Add to Chrome** and Opera shows **Add to Opera**.

**Firefox:** not on addons.mozilla.org yet. Load it from source (below); Firefox keeps a temporary add-on until it restarts.

**Safari on a Mac:** not on the Mac App Store yet. Build [`plugins/safari`](../safari/README.md) until the Mac App Store listing is live (macOS 13 and Safari 17 or later; building needs Xcode 27). Without an Apple Developer signature, Safari shows the build only while Settings > Developer > "Allow unsigned extensions" is on.

Other Chromium browsers that install from the Chrome Web Store, such as Vivaldi and Arc, get the same build; we haven't tested it in them.

## Build and load unpacked

To run your own build, for development or to try changes before they reach the stores:

```bash
bun run --filter @qrdx/chrome-extension build           # Chrome, Edge, Brave, Opera: writes plugins/chrome/dist
bun run --filter @qrdx/chrome-extension build:firefox   # also writes plugins/chrome/dist-firefox
```

Chrome, Edge, Brave and Opera load `dist/`:

1. Open the extensions page (`chrome://extensions`, `edge://extensions`, `brave://extensions` or `opera://extensions`) and turn on **Developer mode**.
2. Click **Load unpacked** and select `plugins/chrome/dist`.
3. Pin QRdx from the extensions menu, then click its icon on any page.

Firefox (140 or later) loads `dist-firefox/`:

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and select `plugins/chrome/dist-firefox/manifest.json`.
3. Pin QRdx from the extensions (puzzle-piece) menu.

`dist/` contains `manifest.json`, `popup.html`, `popup.css`, `popup.js`, `background.js` (service worker) and `icons/`. `dist-firefox/` holds the same files; only its manifest differs.

There is one manifest, `public/manifest.json`. `scripts/build-firefox.mjs` derives the Firefox one from it (`scripts/manifests.mjs`): a background script in place of the service worker, no `minimum_chrome_version`, and `browser_specific_settings.gecko` with the add-on id `extension@qrdx.dev`, Firefox 140 as the minimum (the first with the data collection declaration AMO requires; it also covers `action.openPopup`, `storage.session` and `ClipboardItem`) and `data_collection_permissions: { required: ["none"] }`. Check it with `bun run --filter @qrdx/chrome-extension lint:firefox` (Mozilla's `web-ext lint`).

For development, run `bun run --filter @qrdx/chrome-extension dev` (tsup watch) and press the reload button on the extension card after each change. Type-check with `bun run --filter @qrdx/chrome-extension typecheck` and run the tests with `bun run --filter @qrdx/chrome-extension test`.

## Store packages

```bash
bun run --filter @qrdx/chrome-extension package
```

builds both targets, lints the Firefox one and writes one zip per store to `plugins/chrome/release/` (not committed), with their SHA-256:

| File | Store |
|---|---|
| `qrdx-chrome-<version>.zip` | Chrome Web Store |
| `qrdx-edge-<version>.zip` | Microsoft Edge Add-ons |
| `qrdx-opera-<version>.zip` | Opera add-ons |
| `qrdx-firefox-<version>.zip` | Firefox Add-ons (AMO) |
| `qrdx-firefox-source-<version>.zip` | The source AMO asks for, since the JavaScript is bundled and minified (Opera's reviewers can use it too) |

The Chrome, Edge and Opera zips hold the same files. The source zip is this monorepo trimmed to `packages/qrdx`, `packages/typescript-config` and `plugins/chrome`, with [AMO-SOURCE.md](AMO-SOURCE.md) as its README. `bun run --filter @qrdx/chrome-extension verify:firefox-source` unzips it into an empty folder, installs, builds and checks that the result matches the Firefox and Chromium zips byte for byte. Raise `version` in `public/manifest.json` and `package.json` (a test checks they match) before each upload.

What each store asks for, and the listing copy: [STORES.md](STORES.md).

## Permissions

| Permission | Why |
|---|---|
| `activeTab` | Read the current tab's URL, only after you click the extension icon or one of its menu items. No access to page content. |
| `contextMenus` | The "QR code for this link / image / selected text" menu items. |
| `storage` | Remember your last style locally, and hand a context-menu value to the popup (`storage.session`, cleared as soon as the popup reads it). |

There are no host permissions and no content scripts.

When you use a context-menu item, the extension opens its popup with `action.openPopup()` (Chrome 127+, Firefox 109+, Safari 16+). If the browser can't open the popup, it opens the same page in a small window instead. Safari forgets extension menus when it quits, so the extension also makes them each time the browser starts.

## Privacy

No data leaves your browser. QR codes are drawn locally by the bundled `qrdx` library; the extension makes no network requests, has no analytics and no account. Your last style is stored in the browser's extension storage (`storage.local`) on this device only (not synced). The page URL, link, image address or selected text you turn into a QR code is never sent anywhere. "Open in QRdx" opens the playground at https://qrdx.dev/playground in a new tab, only when you click it. The link names the browser the extension runs in (for example `ref=firefox-extension`) so QRdx can count visits from each one; nothing else about you goes with it. When the code holds a web address (http or https, without a user name or password), the address is passed after a `#` in the link: browsers never send that part to a server, and the playground reads it on your device, fills it in and removes it from the address bar. Selected text and anything else that isn't a web address are never passed. This is the same in every browser, Safari included (`ref=safari-extension`). In Safari the extension comes inside a small Mac app that only shows whether the extension is on and opens Safari's settings; the app makes no network requests and collects nothing.

## Icons

`public/icons/icon-{16,32,48,128}.png` are generated from `apps/app/public/logo.png`. To regenerate (ImageMagick):

```bash
cd plugins/chrome
for s in 16 32 48 128; do magick ../../apps/app/public/logo.png -filter Lanczos -resize ${s}x${s} -strip public/icons/icon-$s.png; done
```
