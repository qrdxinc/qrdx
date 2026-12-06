# @qrdx/react-native

QR codes for React Native and Expo. `QRCode` runs [qrdx](https://www.npmjs.com/package/qrdx)'s own engine and draws its output with [react-native-svg](https://github.com/software-mansion/react-native-svg), so it takes the same props as qrdx's React `QRCode` and draws the same styles: dot patterns, eye shapes, gradients, logos, frames, the official frame library and the rest. A ref saves the code as a PNG.

Docs: https://qrdx.dev/docs/react-native

## Install

It needs React 19.1 or newer, React Native 0.81 or newer and react-native-svg 15.12.1 or newer. Expo SDK 54 and later come with all three.

With Expo:

```bash
npx expo install react-native-svg
npm install @qrdx/react-native
```

Without Expo, install both, then the iOS pods react-native-svg needs:

```bash
npm install @qrdx/react-native react-native-svg
cd ios && pod install
```

The package adds no native code of its own.

## Use

```tsx
import { QRCode } from "@qrdx/react-native";

export function MenuCode() {
  return (
    <QRCode
      value="https://example.com/menu"
      size={240}
      bodyPattern="rounded"
      cornerEyePattern="leaf"
      frame={{ style: "banner-bottom", text: "Scan for the menu" }}
      accessibilityLabel="QR code for the menu"
    />
  );
}
```

`QRCode` takes every design prop of qrdx's React `QRCode` (`value`, `size`, colors, `bodyPattern`, the eye shapes, `logo` and `logoOptions`, `frame` and the rest). Any other prop is a React Native view prop and goes on the `Svg` view: `style`, `testID`, `accessibilityLabel`, `onLayout`. A logo can be a data URL or an http(s) URL.

## Save a PNG

```tsx
import { QRCode, type QRCodeHandle } from "@qrdx/react-native";
import { useRef } from "react";
import { Button, View } from "react-native";

export function SaveCode({ onPNG }: { onPNG: (base64: string) => void }) {
  const code = useRef<QRCodeHandle>(null);
  return (
    <View>
      <QRCode ref={code} value="https://example.com" size={240} />
      <Button
        title="Save PNG"
        onPress={async () => {
          const base64 = await code.current?.toPNG();
          if (base64) onPNG(base64);
        }}
      />
    </View>
  );
}
```

The docs page writes the PNG to a file with expo-file-system and shares it with expo-sharing.

- `toPNG()`: base64 PNG, without a `data:` prefix, drawn by react-native-svg at the size the code has on screen in device pixels (240 points on a 3× screen gives 720 × 720).
- `toDataURL()`: the same PNG as a `data:image/png;base64,…` URL.
- `toSVG()`: the SVG markup, as qrdx's `toSVGString` writes it.

The package also re-exports the parts of `qrdx/core` that need no browser: `toSVGString`, `resolveQRCodeProps`, `getQRModuleCount`, `getOfficialFrame`, `OFFICIAL_FRAME_INDEX`, `createQRArtImage`, `createQRSilhouette`, the style lists (`BODY_PATTERN`, `CORNER_EYE_PATTERNS`, `CORNER_EYE_DOT_PATTERNS`, `FRAME_STYLES`, `BUILT_IN_FRAMES`, `MODULE_FINISHES`, `QR_SHAPES`, `PALETTE_PRESETS`, `PALETTE_MODES`) and the design types.

## What draws differently

- Angular gradients show faint lines between the thin wedges the engine paints them with: react-native-svg ignores `shape-rendering`, so it smooths their edges.
- Square modules that touch can show a hairline seam between them at some sizes.
- Frame labels are drawn in the platform's system font, since React Native has no CSS font lists.
- The web's download helpers need a browser's canvas and aren't exported. Use `toPNG()` and `toSVG()`, or qrdx's [Image API](https://qrdx.dev/docs/developers/image-api) for other formats.
- Metro adds the whole engine to an app: in the example app's production bundle (Expo SDK 58, iOS) qrdx and its dependencies are about 2.9 MB of the 4 MB of JavaScript, 1.8 MB of that the official frame library.

## The example app

[`example/`](example) is an Expo app (SDK 58) that draws a few styles, shows the PNG `toPNG()` returns and shares it. It installs this package from a tarball, the way an app installs it from npm, and stays out of the monorepo's workspace. You need [Bun](https://bun.com), Node.js 22 and the repository set up (`bun install` and `bun run --filter qrdx build:inplace` at the root); the iOS simulator needs Xcode.

```bash
cd packages/react-native/example
bun run sdk        # builds the package and packs it into example/.sdk
bun install        # installs Expo, React Native and the packed package
bun run ios        # starts Metro and opens the app in Expo Go on the iOS simulator
```

`bun run android` opens it on an Android emulator, and `bun run start` prints a QR code for Expo Go on a phone. After changing the package, run `bun run sdk` and `bun install --force` again. `bun run export:ios` builds the production bundle, compiled to Hermes bytecode, into `example/dist`.

## Develop

From the repository root, after `bun install`:

```bash
bun run --filter @qrdx/react-native build      # tsup: ESM, CJS and types in dist/
bun run --filter @qrdx/react-native test       # vitest, with react-native-svg's components mocked
bun run --filter @qrdx/react-native typecheck
```

The tests turn every style the engine draws, every official frame included, into react-native-svg elements, and fail when the engine starts writing an SVG tag or attribute the package hasn't been checked against.

## License

MIT
