#!/bin/sh
# Makes the small copies of every product photo that the grids use.
# Run from the website folder after adding or replacing photos:   sh tools/make-thumbs.sh
# Needs cwebp (macOS: brew install webp). Full-size photos are left untouched.
set -e
cd "$(dirname "$0")/.."
for dir in assets/shop assets/products; do
  mkdir -p "$dir/sm"
  for f in "$dir"/*.webp; do
    out="$dir/sm/$(basename "$f")"
    if [ ! -f "$out" ] || [ "$f" -nt "$out" ]; then
      cwebp -quiet -q 74 -resize 600 0 "$f" -o "$out"
      echo "made $out"
    fi
  done
done
