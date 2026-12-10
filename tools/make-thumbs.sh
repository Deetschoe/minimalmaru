#!/bin/sh
# Makes the small copies of every product photo that the grids use.
# Run from the website folder after adding or replacing photos:   sh tools/make-thumbs.sh
# Needs cwebp (macOS: brew install webp). Full-size photos are left untouched.
# A small copy that comes out above 60 KB (busy photos: grass, knit close-ups) is made again
# with a 60 KB target, so no single picture holds up a phone on a slow connection.
set -e
cd "$(dirname "$0")/.."
MAX=60000
for dir in assets/shop assets/products; do
  mkdir -p "$dir/sm"
  for f in "$dir"/*.webp; do
    out="$dir/sm/$(basename "$f")"
    if [ ! -f "$out" ] || [ "$f" -nt "$out" ]; then
      cwebp -quiet -q 74 -resize 600 0 "$f" -o "$out"
      echo "made $out"
    fi
    if [ "$(wc -c < "$out")" -gt 63000 ]; then
      cwebp -quiet -resize 600 0 -size "$MAX" -pass 6 "$f" -o "$out"
      echo "slimmed $out"
    fi
  done
done
