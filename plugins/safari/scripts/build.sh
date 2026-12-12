#!/bin/sh
# Builds QRdx for Safari from a clean checkout (after `bun install`), without an
# Apple Developer team: the app is signed ad hoc ("Sign to Run Locally"), so
# Safari lists the extension only after Settings > Developer > "Allow unsigned
# extensions". It runs on macOS only and stays out of turbo's tasks.
#
#   plugins/safari/scripts/build.sh
#
# Output: plugins/safari/build/Build/Products/Release/QRdx.app
set -eu

safari=$(cd "$(dirname "$0")/.." && pwd)
root=$(cd "$safari/../.." && pwd)
cd "$root"

bun run --filter qrdx build:inplace
bun run --filter @qrdx/chrome-extension build
node "$safari/scripts/prepare-extension.mjs"
xcodebuild -quiet \
  -project "$safari/QRdx/QRdx.xcodeproj" \
  -scheme QRdx \
  -configuration Release \
  -derivedDataPath "$safari/build" \
  -destination "generic/platform=macOS" \
  CODE_SIGN_IDENTITY=- \
  CODE_SIGN_STYLE=Manual \
  build

echo "build: $safari/build/Build/Products/Release/QRdx.app"
