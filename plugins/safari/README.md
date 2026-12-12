# QRdx for Safari

The [QRdx browser extension](../chrome) for Safari on the Mac, wrapped in the small app Safari needs to install a web extension. The extension is the same one Chrome runs: same popup, same 12 styles, same permissions (`activeTab`, `contextMenus`, `storage`), no host permissions, no content scripts, no network requests, no analytics. Its source stays in `plugins/chrome`; this folder holds only the Mac app and the scripts that bundle the extension into it.

Needs macOS 13 or later and Safari 17 or later. Building needs Xcode 27 or later: the project is in the text `project.xcproj` format Xcode 27 writes.

| Path | What it is |
| --- | --- |
| `QRdx/QRdx.xcodeproj` | The Xcode project: the app (`dev.qrdx.QRdx`) and the extension (`dev.qrdx.QRdx.Extension`), version 0.0.4 (1) |
| `QRdx/QRdx` | The app: one window that says what the extension does, whether Safari has it on, and opens Safari's extension settings (SwiftUI) |
| `QRdx/QRdx Extension` | The extension's bundle: its `Info.plist` and the principal class Safari requires (it does nothing: there's no native code) |
| `QRdx/Shared/PrivacyInfo.xcprivacy` | The privacy manifest, in both bundles: no tracking, no data collected, no required-reason APIs |
| `extension/` | Generated, gitignored: the Chrome build plus a Safari manifest. The project takes the extension's files from here |
| `scripts/` | `build.sh`, `archive.sh`, `prepare-extension.mjs`, `app-icons.sh` |

## Build

From the repository root, after `bun install`:

```bash
plugins/safari/scripts/build.sh
```

It builds the `qrdx` engine (`build:inplace`) and the Chrome extension, fills `extension/`, then runs `xcodebuild` and writes `plugins/safari/build/Build/Products/Release/QRdx.app` (arm64 and x86_64). Nothing here runs in turbo's `build`, `test`, `typecheck` or `lint` tasks, because CI runs on Linux.

Without an Apple Developer team the app is signed ad hoc ("Sign to Run Locally"), so Safari lists the extension only while unsigned extensions are allowed (below). To build in Xcode instead, run `node plugins/safari/scripts/prepare-extension.mjs` after the Chrome build and open `QRdx/QRdx.xcodeproj`; with no team set, Xcode signs it to run locally.

### What `prepare-extension.mjs` changes for Safari

It copies `plugins/chrome/dist` into `extension/` and writes `extension/manifest.json` from `plugins/chrome/public/manifest.json`, so there is no second manifest to keep by hand. Compared with Chrome's it:

- drops `minimum_chrome_version`;
- adds `browser_specific_settings.safari.strict_min_version` `17.0` (the popup uses `URL.canParse`, Safari 17; `storage.session` needs 16.4);
- adds 256 and 512 px icons drawn from `apps/app/public/logo.png` with `sips`, for Safari's settings on Retina screens.

It stops with an error if a file the manifest names is missing, or if `extension/` and the project's file list disagree (the project lists the top-level files one by one, because Safari reads them from the root of the extension's resources; add a new one to the "Resources" group in `project.xcproj`). It warns when the app's `MARKETING_VERSION` isn't the manifest's version, and fails on that with `--release`, which `archive.sh` passes.

## Try it in Safari (unsigned build)

1. Run `plugins/safari/scripts/build.sh`, then `open plugins/safari/build/Build/Products/Release/QRdx.app`. Opening the app once registers the extension (`pluginkit -m -v | grep -i qrdx` lists `dev.qrdx.QRdx.Extension(0.0.4)`).
2. In Safari, choose Safari > Settings > Advanced and tick "Show features for web developers".
3. In Settings > Developer, tick "Allow unsigned extensions" and enter your password. Safari turns this off again every time it quits.
4. In Settings > Extensions, tick QRdx.
5. Open any web page and click the QRdx button in the toolbar.

To see the extension's errors, use Develop > Web Extension Background Content > QRdx, or right-click inside the popup and choose Inspect Element.

## Safari support for what the extension uses

Checked against MDN's browser-compat-data 8.1.13 (10 Dec 2026), plus the reports linked below.

| API | Safari | Notes |
| --- | --- | --- |
| `background.service_worker` (Manifest V3) | 15.4 | |
| `action.openPopup()` | 16 | The context-menu items call it; if it rejects, the extension opens the popup page with `windows.create({ type: "popup" })` (Safari 14) |
| `contextMenus` (`create`, `removeAll`, `onClicked`) | 14 | Safari doesn't keep extension menus after it quits ([Ghostery's fix, Oct 2026](https://github.com/ghostery/ghostery-extension/pull/3698)), so `background.ts` also makes them on `runtime.onStartup` (Safari 14) |
| `storage.local` | 14 | The last style |
| `storage.session` and its `onChanged` | 16.4 | Hands a context-menu value to the popup |
| `tabs.query` | 14 | The current page's address, through `activeTab` |
| `tabs.create` | 14 | "Open in QRdx": Safari doesn't follow `target="_blank"` links on extension pages ([Apple forums 755893](https://developer.apple.com/forums/thread/755893)), so the popup opens the link with `tabs.create`. If that fails it tries `window.open`, then says it couldn't open a new tab |
| `ClipboardItem`, `navigator.clipboard.write` | 13.1 | The engine passes `ClipboardItem` a promise of the PNG, so the write starts inside the click, as Safari requires |
| `<a download>` from the popup | not in compat data for extension pages | WebKit let extension pages download through `<a download>` only from [283220@main](https://github.com/WebKit/WebKit/commit/61868ae02c5fa41a5e00c8d598eb06f388196b08) (Sep 2024). Older Safari opened the file in a tab instead ([Apple forums 679723](https://developer.apple.com/forums/thread/679723)). There's no `downloads` API in Safari |
| `URL.canParse` | 17 | Sets the Safari 17 minimum |

## Permissions

| Permission | Why |
| --- | --- |
| `activeTab` | Read the current tab's address, only after you click the QRdx button or one of its menu items. No access to page content. |
| `contextMenus` | The "QR code for this link / image / selected text" menu items. |
| `storage` | Remember your last style on this Mac, and hand a context-menu value to the popup (session storage, cleared as soon as the popup reads it). |

The app asks for nothing: App Sandbox is on in both bundles with no other entitlements (no network, no file access).

## Privacy

No data leaves your Mac. QR codes are drawn in Safari by the bundled `qrdx` library; the extension makes no network requests, has no analytics and no account, and the app makes no network requests at all. Your last style is stored in the extension's local storage on this Mac only (not synced). The page address, link, image address or selected text you turn into a QR code is never sent anywhere. "Open in QRdx" opens the playground at https://qrdx.dev/playground in a new tab, only when you click it. When the code holds a web address (http or https, without a user name or password), the address is passed after a `#` in the link: browsers never send that part to a server, and the playground reads it on your device, fills it in and removes it from the address bar. Selected text and anything else that isn't a web address are never passed.

## App icon

`QRdx/QRdx/Assets.xcassets/AppIcon.appiconset` is a white macOS icon tile with the QRdx mark, drawn from `apps/app/public/favicon.svg` (the vector form of `logo.png`). To redraw it after the logo changes: `plugins/safari/scripts/app-icons.sh` (needs `brew install imagemagick librsvg`).

## Mac App Store

The project is ready for the Mac App Store except for signing: App Sandbox on, a privacy manifest, category Utilities (`LSApplicationCategoryType`), copyright "© 2026 QRdx", `ITSAppUsesNonExemptEncryption` NO (no encryption, so no export questions per upload), and `DEVELOPMENT_TEAM` left empty.

What the owner needs first:

1. A paid Apple Developer Program membership, and its team id (10 characters, on developer.apple.com > Account > Membership).
2. Xcode signed in to an account on that team (Xcode > Settings > Accounts).
3. An app record in App Store Connect (Apps > + > New App): platform macOS, bundle id `dev.qrdx.QRdx`, SKU of your choice. If the bundle id isn't in the list, register `dev.qrdx.QRdx` and `dev.qrdx.QRdx.Extension` under Certificates, Identifiers & Profiles > Identifiers first (`archive.sh` signs automatically with `-allowProvisioningUpdates`, which can also register them).

Then, from the repository root:

```bash
plugins/safari/scripts/archive.sh <TEAM_ID>          # archive, then export build/export/QRdx.pkg
plugins/safari/scripts/archive.sh <TEAM_ID> upload   # archive, then upload to App Store Connect
```

It stops if the app's version isn't the extension's manifest version. For each new upload raise `CURRENT_PROJECT_VERSION` (and `MARKETING_VERSION` with the extension's version) in both targets of `QRdx.xcodeproj/project.xcproj`. A `.pkg` from the first form can be uploaded with Apple's Transporter app.

### Listing copy

**Name** (30 characters at most): QRdx — QR code for this page

**Subtitle** (30 at most): Styled QR codes in Safari

**Promotional text** (170 at most):

> Turn the page you're on into a styled QR code in one click. 12 styles, your colors, PNG or SVG up to 2048 px. Made on your Mac: no account, no tracking.

**Description:**

> Turn the page you're on into a good-looking QR code in one click.
>
> QRdx adds a button to Safari's toolbar. Click it and it shows a QR code for the current page. Pick one of 12 styles from the QRdx playground (Classic, Minimal, Modern, Tidal, Nature, Sunset, Lavender, Caffeine, Daydream, Midnight, Neon, Cyberpunk), adjust the foreground and background colors, and download it as PNG or SVG at up to 2048 × 2048 px, or copy the image to your clipboard.
>
> Right-click any link, image or selected text and choose "QR code for this link", "QR code for this image" or "QR code for selected text" to make a code for exactly that. You can also edit the content in the popup to encode any text or address.
>
> Helpful checks: QRdx tells you when the content is too long for a QR code, when your colors don't have enough contrast to scan reliably, and when a code is light on dark.
>
> Private by design: codes are made on your Mac. No account, no tracking, no network requests. Your last style is remembered on this Mac only.
>
> To start, open QRdx, click Open Safari Settings and tick QRdx in Extensions. Needs Safari 17 or later.
>
> Want a logo in the middle, more patterns or decorative templates? Open the full editor at qrdx.dev.

**Keywords** (100 bytes at most): qr code,qr,generator,maker,link,url,png,svg,share,barcode,web page,custom,colors,extension,toolbar

**Support URL:** https://qrdx.dev/support (lands on the contact page with support@qrdx.dev, as Apple asks)

**Marketing URL:** https://qrdx.dev

**Privacy Policy URL:** https://github.com/qrdxinc/qrdx/blob/main/plugins/chrome/README.md#privacy, the privacy policy every store uses ([STORES.md](../chrome/STORES.md)). It names Safari and the Mac app once this change is on `main`; this README's [Privacy](#privacy) section says the same.

**Category:** Utilities

**Copyright:** 2026 QRdx (App Store Connect adds the ©)

**Price:** Free

**App Privacy:** Data Not Collected. Tracking: no.

**Age rating:** every question "None" or "No", which gives 4+.

**App Review notes:** Open QRdx, click Open Safari Settings and tick QRdx under Extensions. Then open any web page in Safari and click the QRdx button in the toolbar, or right-click a link, image or selected text and choose the QRdx item. No account or sign-in.

**Screenshots** (Mac: 16:10 at 1280 × 800, 1440 × 900, 2560 × 1600 or 2880 × 1800, per [Apple's specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications)): four at 2560 × 1600, made from the real popup build rendered in WebKit, are kept outside the repository (in the owner's `~/Downloads/qrdx-extension-stores-0.0.4/mac-app-store/`). Captions:

1. A QR code for this page.
2. 12 styles. Your colors.
3. Right-click anything.
4. Made on your Mac.
