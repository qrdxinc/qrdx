# QRdx for Firefox: source code

The source of the QRdx add-on (`extension@qrdx.dev`) for addons.mozilla.org reviewers (and Opera add-ons reviewers, who build the same way). It comes from the QRdx monorepo, https://github.com/qrdxinc/qrdx, trimmed to the three folders the add-on is built from:

- `plugins/chrome`: the extension (one source for Chrome, Edge, Opera and Firefox),
- `packages/qrdx`: the QR code library it bundles (MIT, published to npm as `qrdx`),
- `packages/typescript-config`: shared TypeScript settings.

The root `package.json` and `bun.lock` are the monorepo's, cut down to those three workspaces; every dependency stays at the version the monorepo locks.

## What is generated

`popup.js` and `background.js` are bundled and minified by [tsup](https://github.com/egoist/tsup) (esbuild), both open source. The popup bundle holds React 19 and the `qrdx` library, which is built from `packages/qrdx/src` first. There is no obfuscation and no remote code: the add-on makes no network requests.

`popup.html`, `popup.css` and `icons/` are copied from `plugins/chrome/public` as they are. `manifest.json` is written by `plugins/chrome/scripts/build-firefox.mjs` from `plugins/chrome/public/manifest.json` (the Chrome manifest, with a background script in place of the service worker and `browser_specific_settings` added).

## Build

Tools: [Bun](https://bun.sh) 1.4.4 installs the packages and runs the scripts; Node.js runs the build tools (tested with Node.js 22.13.1 on macOS, arm64). Any OS with Node.js 22 or later and Bun 1.4.4 should do.

```bash
# Bun, if it isn't installed: npm install -g bun@1.4.4
bun install --frozen-lockfile
bun run --filter qrdx build:inplace                       # the library, into packages/qrdx/dist
bun run --filter @qrdx/chrome-extension build:firefox     # the add-on, into plugins/chrome/dist-firefox
```

`plugins/chrome/dist-firefox` is then the same, file for file, as the submitted package:

```bash
mkdir submitted && unzip -q qrdx-firefox-*.zip -d submitted
diff -r plugins/chrome/dist-firefox submitted && echo identical
```

The same build also writes `plugins/chrome/dist`, the package for Chrome, Edge and Opera, which compares the same way with `qrdx-opera-*.zip`.

In the monorepo, `bun run --filter @qrdx/chrome-extension verify:firefox-source` does all of this in an empty temporary folder.
