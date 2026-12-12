# Store listings

What each extension store asks for, filled in for QRdx. One build serves every browser store: `bun run --filter @qrdx/chrome-extension package` writes the packages to `release/` (see [README](README.md#store-packages)). Safari's package for the Mac App Store is a Mac app built from [`plugins/safari`](../safari/README.md) around the same extension. The privacy policy for every store is [README.md#privacy](README.md#privacy).

Requirements were checked on 12 December 2026 against each store's own documentation, linked in each section. Stores change their forms; check the dashboard against this page when submitting.

## Shared copy

**Name** (from the manifest, 28 characters): QRdx — QR code for this page

**Summary** (from the manifest's `description`, 116 characters):

> Styled QR codes for this page, any link, image or selected text. Download PNG or SVG, or copy. Made in your browser.

**Description** (1,099 characters):

> Turn the page you're on into a good-looking QR code in one click.
>
> QRdx shows a QR code for the current tab the moment you open it. Pick one of 12 styles from the QRdx playground (Classic, Minimal, Modern, Tidal, Nature, Sunset, Lavender, Caffeine, Daydream, Midnight, Neon, Cyberpunk), adjust the foreground and background colors, and download it as PNG or SVG at up to 2048 × 2048 px, or copy the image straight to your clipboard.
>
> Right-click any link, image or selected text and choose "QR code for this link", "QR code for this image" or "QR code for selected text" to make a code for exactly that. You can also edit the content in the popup to encode any text or URL.
>
> Helpful checks: QRdx tells you when the content is too long for a QR code, when your colors don't have enough contrast to scan reliably, and when a code is light on dark.
>
> Private by design: everything happens in your browser. No account, no tracking, no network requests. Your last style is remembered on this device only.
>
> Want a logo in the middle, more patterns or decorative templates? Open the full editor at qrdx.dev.

**Single purpose:** Generate QR codes for the current page, links, images and selected text.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `activeTab` | Reads the current tab's address, only after the user clicks the extension's button or one of its menu items, to put it in the QR code. No access to page content. |
| `contextMenus` | Adds "QR code for this link", "QR code for this image" and "QR code for selected text" to the right-click menu. |
| `storage` | Remembers the user's last style on this device (`storage.local`) and hands a right-click value to the popup (`storage.session`, cleared as soon as the popup reads it). |

No host permissions, no content scripts, no remote code.

**Data:** none collected or transmitted. QR codes are drawn in the browser; the extension makes no network requests and has no analytics. "Open in QRdx" opens qrdx.dev only when clicked; a web address in the code goes after the `#` of that link, which browsers never send to a server.

**URLs:**

| Field | Value |
|---|---|
| Website | https://qrdx.dev |
| Support | https://github.com/qrdxinc/qrdx/issues (email: support@qrdx.dev) |
| Privacy policy | https://github.com/qrdxinc/qrdx/blob/main/plugins/chrome/README.md#privacy |
| Source | https://github.com/qrdxinc/qrdx/tree/main/plugins/chrome |

**Screenshot captions** (for stores that take them):

1. A styled QR code for the page you're on, in one click.
2. Choose from 12 styles, then fine-tune the colors.
3. Right-click any link, image or selected text to make its QR code.
4. Made in your browser: no account, no tracking, no network requests.

**Images** are made from the real popup build and kept out of the repository. For 0.0.4 they are in `~/Downloads/qrdx-extension-stores-0.0.4/<store>/`, next to that store's package.

## Chrome Web Store

Package: `qrdx-chrome-<version>.zip`. Listing: https://chromewebstore.google.com/detail/bpepiomjdoicpmbihlohodghdglkhicc (live, version 0.0.3 on 12 December 2026). The listing also offers the extension in other browsers: **Add to Brave** in Brave, **Add to Chrome** in Edge and **Add to Opera** in Opera.

| Field | Requirement | QRdx |
|---|---|---|
| Name, summary | From the manifest; summary at most 132 characters | Shared copy |
| Description | Free text | Shared copy |
| Category | One | Tools |
| Language | One | English |
| Store icon | 128 × 128 PNG | `store-icon-128.png` (the package's icon) |
| Screenshots | 1 to 5, 1280 × 800 or 640 × 400 | `screenshot-1` … `screenshot-4` (1280 × 800) |
| Small promo tile | Optional, 440 × 280 | `promo-small-440x280.png` |
| Marquee promo tile | Optional, 1400 × 560 | `promo-marquee-1400x560.png` |
| Privacy tab | Single purpose, a justification for each permission, remote code (No), data usage (none ticked; tick the three certifications), privacy policy URL | Shared copy |
| Homepage / support URL | Optional | Shared URLs |

An update keeps the item: upload the new package on the item's Package tab, then submit for review. The 0.0.4 privacy answers are unchanged from 0.0.3: same permissions, still no data collected.

Sources: [Complete your listing information](https://developer.chrome.com/docs/webstore/cws-dashboard-listing), [Supplying images](https://developer.chrome.com/docs/webstore/images), [Fill out the privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy).

## Microsoft Edge Add-ons

Package: `qrdx-edge-<version>.zip` (the same files as the Chrome package; Edge runs Chrome Manifest V3 extensions as they are). Submitted through Partner Center; certification can take up to seven business days.

| Field | Requirement | QRdx |
|---|---|---|
| Extension name, short description | From the manifest, read-only in Partner Center | Shared copy |
| Description | Required, 250 to 10,000 characters | Shared copy |
| Category | Required, one (Microsoft's docs don't list the choices) | Productivity, or the closest Partner Center offers |
| Extension logo | Required, 1:1, 300 × 300 recommended, at least 128 × 128 | `logo-300x300.png` |
| Small promotional tile | Optional, 440 × 280 | `promo-small-440x280.png` |
| Large promotional tile | Optional, 1400 × 560 PNG | `promo-marquee-1400x560.png` |
| Screenshots | Optional, up to 6, 640 × 480 or 1280 × 800 | `screenshot-1` … `screenshot-4` (1280 × 800) |
| Search terms | Optional, up to 7 terms, 30 characters each, 21 words in all | QR code, QR code generator, QR, SVG, PNG, link to QR, selected text |
| Website, support contact | Optional | Shared URLs |
| Privacy page | Single purpose, a justification for each permission, remote code (No), data usage (none), privacy policy URL | Shared copy |
| Availability | Public, all markets | Public, all markets |
| Notes for certification | Optional | "No account needed. Click the toolbar button on any page for its QR code; right-click a link, an image or selected text for the menu items. Everything runs locally; the only link out is Open in QRdx (qrdx.dev)." |

Sources: [Publish a Microsoft Edge extension](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension).

## Opera add-ons

Package: `qrdx-opera-<version>.zip` (the same files as the Chrome package). Submitted at https://addons.opera.com/developer/.

| Field | Requirement | QRdx |
|---|---|---|
| Name | Short, can't suggest Opera made it | From the manifest |
| Summary | One sentence: what the extension does | Shared summary |
| Description | Must say how to use it and what it looks like | Shared copy |
| Category | One of Accessibility, Appearance, Entertainment, Games, Music, News & Blogging, Pictures, Productivity, Reference, Shopping, Social, Travel, Weather, Web Development | Productivity |
| License | Choose one (without a EULA, CC BY-NC-ND 4.0 applies) | MIT, the extension's license |
| Screenshots | 612 × 408 preferred, 800 × 600 at most, white background, no interlaced PNGs | `screenshot-*-800x600.png` (the popup on white) |
| Icon | From the package; no separate size given | `icon-128.png` if the form asks |
| Support page | Optional, must be about the extension | Shared support URL |

Opera's reviewers must be able to read the code: minified code needs a link to the unminified source and instructions that produce the same files. Give them the GitHub source at the release commit and `qrdx-firefox-source-<version>.zip`: its README builds `plugins/chrome/dist`, byte for byte the Opera package (`bun run verify:firefox-source` checks it).

Sources: [Publishing guidelines](https://help.opera.com/en/extensions/publishing-guidelines/), [Acceptance criteria](https://help.opera.com/en/extensions/acceptance-criteria/).

## Firefox Add-ons (AMO)

Packages: `qrdx-firefox-<version>.zip` (built from `dist-firefox/`) and `qrdx-firefox-source-<version>.zip` (the source package AMO asks for, since the JavaScript is bundled and minified). Add-on id `extension@qrdx.dev`, Firefox 140 or later, desktop only.

| Field | Requirement | QRdx |
|---|---|---|
| Compatible platforms | Firefox and/or Firefox for Android | Firefox only (the manifest has no `gecko_android`) |
| Source code | Required for bundled or minified code; build instructions in a README; at most 200 MB | `qrdx-firefox-source-<version>.zip` (its README is `AMO-SOURCE.md`) |
| Name | Free text | From the manifest |
| Summary | At most 250 characters | Shared summary |
| Description | Free text, some HTML/Markdown | Shared copy |
| Categories | Up to 2 | Other |
| Tags | Optional | qr code, qr code generator, svg, png |
| Support email and website | Optional | support@qrdx.dev, https://github.com/qrdxinc/qrdx/issues |
| License | Required | MIT License |
| Privacy policy | Only if data is transmitted | Not needed: nothing is transmitted (`data_collection_permissions: { required: ["none"] }`); the README link is there if wanted |
| Icon | Optional upload, 32 × 32 and 64 × 64 PNG or JPEG; else the manifest's | `icon-64.png`, `icon-32.png` |
| Screenshots | No set limit, 1280 × 800 recommended (1.6:1) | `screenshot-1` … `screenshot-4` (1280 × 800) |

**Notes for reviewers:**

> QRdx draws QR codes locally with the bundled qrdx library (MIT, https://github.com/qrdxinc/qrdx/tree/main/packages/qrdx) and React. popup.js and background.js are bundled and minified with tsup (esbuild); the attached source package rebuilds them byte for byte (see its README.md: bun install --frozen-lockfile, then two build commands). The two UNSAFE_VAR_ASSIGNMENT warnings are in React DOM's handler for its dangerouslySetInnerHTML prop; neither the extension nor qrdx passes that prop. The Android min-version warning is expected: the add-on is not offered for Android. No account, no network requests, no data collected.

Sources: [Submitting an add-on](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/), [Source code submission](https://extensionworkshop.com/documentation/publish/source-code-submission/), [Built-in data collection consent](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/), [Version compatibility](https://extensionworkshop.com/documentation/publish/version-compatibility/), [Create an appealing listing](https://extensionworkshop.com/documentation/develop/create-an-appealing-listing/), categories from the [AMO API](https://addons.mozilla.org/api/v5/addons/categories/).

## Mac App Store (Safari)

Not listed yet. Safari extensions ship inside a Mac app, so this is an app listing in App Store Connect, not an extension store: `plugins/safari` wraps the same extension in the app `dev.qrdx.QRdx` (extension `dev.qrdx.QRdx.Extension`), macOS 13 and Safari 17 or later. It needs an Apple Developer Program membership and an App Store Connect app record first. Then `plugins/safari/scripts/archive.sh <TEAM_ID> upload` archives, signs and uploads it ([Safari README](../safari/README.md#mac-app-store)). The listing copy is in that README, under "Listing copy"; the screenshots for 0.0.4 are in `~/Downloads/qrdx-extension-stores-0.0.4/mac-app-store/`.

| Field | Requirement | QRdx |
|---|---|---|
| Name | 2 to 30 characters | QRdx — QR code for this page |
| Subtitle | At most 30 characters | Styled QR codes in Safari |
| Promotional text | At most 170 characters | Safari README |
| Description | At most 4,000 characters | Safari README (the shared copy, plus how to turn the extension on) |
| Keywords | At most 100 bytes; no other apps' or companies' names | Safari README |
| Screenshots | Mac: 1 to 10, 16:10 at 1280 × 800, 1440 × 900, 2560 × 1600 or 2880 × 1800 | `screenshot-1` … `screenshot-4` (2560 × 1600) |
| Category | Primary and secondary; the primary should match the app's category in Xcode | Utilities (the app's `LSApplicationCategoryType`) |
| Support URL | Must lead to contact details | https://qrdx.dev/support |
| Privacy policy URL | Required for macOS apps | https://github.com/qrdxinc/qrdx/blob/main/plugins/chrome/README.md#privacy (covers Safari and the Mac app) |
| App Privacy | Data types collected | Data Not Collected; no tracking (the app and the extension carry a privacy manifest saying so) |
| Copyright | Year and owner; App Store Connect adds the © | 2026 QRdx |
| Age rating | Questionnaire | Every answer "None" or "No" (4+) |
| Price | | Free |

Sources: [App information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information), [Platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information), [Screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications).
