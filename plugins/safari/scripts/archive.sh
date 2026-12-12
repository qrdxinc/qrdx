#!/bin/sh
# Archives QRdx for the Mac App Store and exports the package App Store Connect
# takes, signed with the owner's Apple Developer team. Needs a paid Apple
# Developer Program membership, Xcode signed in to an account on that team
# (Xcode > Settings > Accounts), and the app record (bundle id dev.qrdx.QRdx)
# in App Store Connect before an upload.
#
#   plugins/safari/scripts/archive.sh <TEAM_ID>          writes build/export/QRdx.pkg
#   plugins/safari/scripts/archive.sh <TEAM_ID> upload   uploads it to App Store Connect
#
# It stops if the app's version (MARKETING_VERSION in QRdx.xcodeproj) isn't the
# extension's manifest version. Raise CURRENT_PROJECT_VERSION for every upload.
set -eu

team=${1:?usage: archive.sh <TEAM_ID> [upload]}
destination=${2:-export}
safari=$(cd "$(dirname "$0")/.." && pwd)
root=$(cd "$safari/../.." && pwd)
cd "$root"

bun run --filter qrdx build:inplace
bun run --filter @qrdx/chrome-extension build
node "$safari/scripts/prepare-extension.mjs" --release

archive="$safari/build/QRdx.xcarchive"
rm -rf "$archive" "$safari/build/export"
xcodebuild -quiet \
  -project "$safari/QRdx/QRdx.xcodeproj" \
  -scheme QRdx \
  -configuration Release \
  -archivePath "$archive" \
  -destination "generic/platform=macOS" \
  -allowProvisioningUpdates \
  DEVELOPMENT_TEAM="$team" \
  CODE_SIGN_STYLE=Automatic \
  archive

options="$safari/build/ExportOptions.plist"
cat > "$options" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>method</key>
	<string>app-store-connect</string>
	<key>destination</key>
	<string>$destination</string>
	<key>teamID</key>
	<string>$team</string>
	<key>signingStyle</key>
	<string>automatic</string>
	<key>manageAppVersionAndBuildNumber</key>
	<false/>
</dict>
</plist>
PLIST

xcodebuild -quiet \
  -exportArchive \
  -archivePath "$archive" \
  -exportPath "$safari/build/export" \
  -exportOptionsPlist "$options" \
  -allowProvisioningUpdates

echo "archive: $archive ($destination: $safari/build/export)"
