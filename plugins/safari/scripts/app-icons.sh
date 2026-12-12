#!/bin/sh
# Redraws the app icon set (QRdx/QRdx/Assets.xcassets/AppIcon.appiconset) from
# the QRdx mark: a white macOS icon tile with the blue mark in the middle. The
# mark comes from apps/app/public/favicon.svg, the vector form of
# apps/app/public/logo.png, so the 1024 px icon stays sharp. Needs ImageMagick
# and librsvg (brew install imagemagick librsvg). The PNGs are committed; run
# this only when the logo changes.
set -eu

safari=$(cd "$(dirname "$0")/.." && pwd)
root=$(cd "$safari/../.." && pwd)
icons="$safari/QRdx/QRdx/Assets.xcassets/AppIcon.appiconset"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Apple's macOS icon grid: an 824 px tile on a 1024 px canvas, with a soft
# shadow below it. The mark fills about 63% of the tile.
rsvg-convert -w 720 -h 720 "$root/apps/app/public/favicon.svg" -o "$work/mark.png"
magick -size 1024x1024 xc:none \
  \( -size 1024x1024 xc:none -fill "rgba(0,0,0,0.3)" \
    -draw "roundrectangle 100,112 923,935 185,185" -blur 0x14 \) -composite \
  \( -size 1024x1024 xc:none -fill white \
    -draw "roundrectangle 100,100 923,923 185,185" \) -composite \
  "$work/mark.png" -geometry +152+152 -composite \
  "$work/icon-1024.png"

for size in 16 32 128 256 512; do
  magick "$work/icon-1024.png" -filter Lanczos -resize "${size}x${size}" -strip \
    "PNG32:$icons/mac-icon-${size}@1x.png"
  double=$((size * 2))
  magick "$work/icon-1024.png" -filter Lanczos -resize "${double}x${double}" -strip \
    "PNG32:$icons/mac-icon-${size}@2x.png"
done

echo "app-icons: wrote $icons"
