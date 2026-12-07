# QRdx for Adobe Express

An Adobe Express add-on that adds styled QR codes to a design, built with the [`qrdx`](../../packages/qrdx) library. It isn't in Adobe's add-on marketplace yet: run it from source in Adobe Express's developer mode, as [Run it in Adobe Express](#run-it-in-adobe-express) describes.

- **Content:** a link, text, a Wi-Fi network, a contact card (vCard 3.0), an email, a phone call or a text message (SMS). Each kind has its own form and says what's wrong before you add anything: a password too short for WPA, a link with a space in it, content too long for one code.
- **Design:** one of the 12 styles the Chrome extension and the Figma plugin offer, with your own colors, or a theme you saved in QRdx. Saved themes need a QRdx API key that can read themes (a Read only key can; create one at qrdx.dev under Settings → Developers).
- **Scan score:** the preview shows QRdx's scan score for the code as it will go in, with what to fix when it's risky.
- **Vector or PNG:** **Add to page** puts the code in the middle of the page and selects it. It goes in as vector shapes (one filled path per color, grouped) when Adobe Express can draw the design that way, and as a PNG otherwise; the panel says which before you click, and why when it's a PNG. Adobe Express's shapes take solid colors only, so gradients, logos and images, frames with text, and effects such as halos and shadows go in as a PNG, drawn at twice the width on the page (up to 4,000 px). Before offering vector, the panel draws the vector copy and the preview side by side and compares them; if they differ, the code goes in as a PNG.
- **Size:** the code goes in 400 units across unless you change it (96 to 2,000). A frame draws around the code, so a framed design is bigger; the panel says by how much.
- **Drag and drop:** dragging the preview onto the page also works, and always adds a PNG.
- Follows Adobe Express's light or dark theme.

## Privacy

The add-on has no analytics and sends nothing about you or your designs anywhere. It draws codes and scores them in the panel. It makes network requests only for saved themes: to `https://api.qrdx.dev/v1/themes` with your API key, and, when a theme has its own logo at a web address, to that address to load the logo. The key is kept in the add-on's client storage (`addOnUISdk.instance.clientStorage`), which Adobe keeps in your browser; **Forget key** deletes it.

## How it works

| Path | What it is |
| --- | --- |
| `src/manifest.json` | The add-on's manifest (version 2): one panel, `index.html`, with its document sandbox, `code.js` |
| `src/ui/` | The panel (React). `host.ts` is everything it needs from Adobe Express (theme, storage, inserting, drag and drop) behind one interface |
| `src/sandbox/` | The document sandbox, which edits the document: `editor.createPath` for each color, or `editor.createImageContainer` for the PNG |
| `src/core/` | Pure code the tests run under Node: content (`content.ts`), styles (`presets.ts`), saved themes (`themes.ts`), the vector flattener (`vector.ts`) and the vector-or-PNG decision (`design.ts`) |
| `scripts/build.mjs` | Bundles the panel and the sandbox with esbuild into `dist/` |
| `harness/`, `scripts/harness.mjs` | A local test page that runs the panel against a mock of Adobe Express, for screenshots and trying the panel without signing in |
| `test/` | Vitest suites, with fakes of Adobe's two sandbox modules in `test/fakes` |

The content builders match the MCP server's, the 12 styles are the Chrome extension's and the Figma plugin's, and a saved theme draws the way the QRdx editor draws it: `apps/app/tests/plugins/adobe-express.test.ts` checks all three.

## Develop

From the repository root:

```bash
bun install
bun run --filter qrdx build:inplace                     # the add-on imports the engine's dist/
bun run --filter @qrdx/adobe-express-addon build        # writes dist/
bun run --filter @qrdx/adobe-express-addon test         # unit tests and the scan check (under a minute)
bun run --filter @qrdx/adobe-express-addon typecheck
bun run --filter @qrdx/adobe-express-addon harness      # the local test page on http://127.0.0.1:5242
```

The scan check (`test/scan.test.ts`) draws every kind of content in every style and four saved themes at the default size, as vector shapes and as PNGs, and reads each one back with jsQR and zxing-wasm. It prints the counts when run with `bun x vitest run test/scan.test.ts --silent=false` in this folder.

The harness page is labelled as a mock and isn't Adobe Express: it stands in for the theme, storage and inserting, and shows each added code with what jsQR and zxing-wasm read from it. Its Saved themes tab takes any well-formed key (`qrdx_` and 40 more characters) and shows four sample themes. `?theme=dark` shows the dark theme.

## Run it in Adobe Express

You need Node.js 22 (22.22.3 or later), [Bun](https://bun.com/docs/installation) 1.4 and an Adobe account. Adobe's [hello world guide](https://developer.adobe.com/express/add-ons/docs/guides/getting-started/hello-world) has the full steps; in short:

1. Once per computer, create a locally trusted certificate for `localhost` (Adobe's CLI asks for it the first time; it adds a local certificate authority to your system's trust store):

   ```bash
   npx @adobe/ccweb-add-on-ssl@3.11.0 setup --hostname localhost
   ```

2. Build the engine (above), then start the add-on's server, which builds the add-on and serves it on https://localhost:5241:

   ```bash
   bun run --filter @qrdx/adobe-express-addon start
   ```

3. In the latest Chrome, Edge or Safari, open https://www.adobe.com/go/addon-cli (or open a design in Adobe Express, choose **Add-ons** in the left rail and turn on **Add-on Development**). If there's no Add-on Development switch, turn developer mode on first: your avatar → the gear → **Settings** → **Developer Terms** → **Accept and Enable**.
4. In **Test your local add-on**, tick the box and choose **Connect**. Chrome 142 and later should then ask whether Adobe Express may reach devices on your local network: choose **Allow**, or Adobe Express can't load the add-on ([known issues](https://developer.adobe.com/express/add-ons/docs/guides/getting-started/local-development/known-issues-limitations)). If Chrome doesn't ask and Connect fails, open `chrome://settings/content/siteDetails?site=https%3A%2F%2Fexpress.adobe.com` and set two permissions to **Allow**: local network access, and the separate one for apps on this device (loopback, which is what `localhost` is). Then reload Adobe Express and connect again. On Chrome 158 there was no prompt. The add-on loaded only once both permissions (`local-network-access` and `loopback-network` to the Permissions API) were granted.
5. Adobe Express loads the add-on (its manifest names it QRdx). When a file in `src/` changes, `start` rebuilds it and tells Adobe Express to load the new build.

`start` runs `scripts/build.mjs` as its build command through its shebang, which works on macOS and Linux; on Windows it hasn't been tried.

## Publish to Adobe's marketplace

`bun run --filter @qrdx/adobe-express-addon package` builds the add-on and zips `dist/` into `dist.zip` (the package Adobe takes, under 50 MB). Submit it from the [developer distribution page](https://developer.adobe.com/express/add-ons/docs/guides/build/distribute/public-dist), following Adobe's [listing guide](https://developer.adobe.com/express/add-ons/docs/guides/build/distribute/listing-guide) and [submission checklist](https://developer.adobe.com/express/add-ons/docs/guides/build/distribute/review-process/submission-checklist). Adobe's checklist says to call it an add-on in the listing, never a plugin.

- **Icon:** `assets/icon-144.png` (144 × 144, the mark the other QRdx plugins use).
- **Publisher logo** (first submission only): `assets/publisher-logo-250.png` (250 × 250, the same mark).
- **Screenshots:** 1 to 5, 1360 × 800, of the add-on in Adobe Express. The harness's screenshots show a mock, so they can't be used.
- **Help URL:** https://github.com/qrdxinc/qrdx/tree/main/plugins/adobe-express. **Support email:** support@qrdx.dev. **Privacy policy:** https://qrdx.dev/legal/privacy-policy. **EULA:** https://qrdx.dev/legal/terms-of-service.
- **AI usage:** none. **Monetization:** free.
- **Publisher** (first submission only): QRdx, https://qrdx.dev, the logo above and the description below. After submitting, only Adobe can change the publisher profile or the EU trader details, so check them before you submit.
- **Notes to the reviewer:** the text below. Everything but Saved themes works without an account. We give the reviewer no API key: Saved themes is optional and uses the person's own key. The draft doesn't keep these notes, so paste them again after you reopen a saved draft.

Adobe's form takes each keyword only if it has at least 3 characters, so "qr" on its own is refused.

### Listing copy

What we submitted for 0.0.1 on 4 December 2026.

**Name** (25 characters at most): QRdx QR Code Generator

**Summary** (50 at most): Styled QR codes for links, Wi-Fi and contacts

**Description** (1,000 at most):

> Add a QR code to your design in a few clicks. Choose what it opens: a link, a Wi-Fi network, a contact card, an email, a phone call, a text message or plain text. Fill in the details and the add-on checks them as you type.
>
> Pick one of 12 styles and change the colors, or connect your QRdx account with an API key and use a theme you saved in QRdx.
>
> Before you add the code, the add-on shows its scan score and what to fix if it might not scan.
>
> Codes in solid colors usually go in as vector shapes, so they stay sharp at any size. Designs with gradients, logos or effects, and any code whose vector copy doesn't match the preview, go in as a high-resolution PNG. The add-on tells you which before you add it. You can also drag the preview onto the page.
>
> Codes are drawn in the add-on, in your browser. It collects no data. It connects to QRdx only to load your saved themes, with the key you give it.
>
> Made by QRdx (qrdx.dev), the open-source QR code generator.

**Keywords:** qr code, wifi, vcard, contact card, link, print, flyer, poster, menu

**Release notes** (0.0.1):

> First release: QR codes for links, Wi-Fi networks, contact cards, email, phone calls, text messages and plain text, with 12 styles, a scan score, saved QRdx themes, and vector or PNG output.

**Release notes** (0.0.2, for after Adobe finishes reviewing 0.0.1; the rest of the listing stays as above):

> The 12 styles now match the QRdx editor's, in colors that scan more reliably; Ocean Blue is now Tidal and Pastel Dream is now Daydream. Long content, like a full contact card, is drawn with fewer, bigger dots, so it scans from further away. More codes go in as vector shapes instead of a PNG.

The 0.0.1 screenshots show the old styles, so take new ones for 0.0.2.

**Publisher description:**

> QRdx is an open-source QR code platform: a free QR code generator at qrdx.dev, dynamic codes with scan analytics, a REST API, and add-ons for the apps people design in.

**Notes to the reviewer:**

> No account or key is needed to test this add-on. Every feature except Saved themes works without one: choose what the code opens (link, Wi-Fi network, contact card, email, phone call, text message or plain text), fill in the fields, pick a style, then click Add to page or drag the preview onto the page.
>
> Saved themes is optional. It loads themes a person saved in their own QRdx account, using their own QRdx API key (a Read only key is enough). We have not included a key: QRdx accounts and API keys are free at qrdx.dev, and without a key the Saved themes tab only shows how to connect one.
>
> Network: the add-on makes no requests until a key is entered. With a key it calls https://api.qrdx.dev/v1/themes (CORS allows any origin, so no allow-list change is needed) and, if a saved theme has a logo, downloads that logo image. It collects no analytics.
>
> Source code (MIT): https://github.com/qrdxinc/qrdx/tree/main/plugins/adobe-express

## Adobe documentation used

- Manifest: https://developer.adobe.com/express/add-ons/docs/references/manifest/
- Panel SDK (`addOnUISdk`: theme, client storage, drag and drop, the sandbox's API): https://developer.adobe.com/express/add-ons/docs/references/addonsdk/
- Panel and sandbox communication: https://developer.adobe.com/express/add-ons/docs/references/document-sandbox/communication/
- Paths (`editor.createPath`, fill rule): https://developer.adobe.com/express/add-ons/docs/guides/learn/how-to/use-geometry and https://developer.adobe.com/express/add-ons/docs/references/document-sandbox/document-apis/classes/path-node
- Images (`loadBitmapImage`, `createImageContainer`): https://developer.adobe.com/express/add-ons/docs/guides/learn/how-to/use-images
- Groups and positions: https://developer.adobe.com/express/add-ons/docs/guides/learn/how-to/group-elements and https://developer.adobe.com/express/add-ons/docs/guides/learn/how-to/position-elements
- Drag and drop: https://developer.adobe.com/express/add-ons/docs/guides/learn/how-to/drag-and-drop
- Theme: https://developer.adobe.com/express/add-ons/docs/guides/learn/how-to/theme-locale
- Client storage: https://developer.adobe.com/express/add-ons/docs/guides/learn/how-to/local-data-management
- Panel width and spacing: https://developer.adobe.com/express/add-ons/docs/guides/build/design/ux-guidelines/visual-elements
- CLI: https://developer.adobe.com/express/add-ons/docs/guides/getting-started/local-development/dev-tooling

## License

MIT; see [LICENSE](LICENSE). The QRdx name and logo aren't covered by it: see [TRADEMARK.md](../../TRADEMARK.md).
