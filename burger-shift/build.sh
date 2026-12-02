#!/bin/sh
# Concatenate src parts into the single-file deliverable, then minify if terser is available.
set -e
cd "$(dirname "$0")"
RAW=$(mktemp)
{
  cat src/00_head.html
  for f in 10_core 15_mats 20_world 30_render 40_audio 50_game 60_ui 65_vfx 70_boot; do
    printf '\n/* ---- %s ---- */\n' "$f"
    cat "src/$f.js"
  done
  cat src/99_tail.html
} > "$RAW"

TERSER=""
for c in ./node_modules/.bin/terser /tmp/pwtest/node_modules/.bin/terser; do
  [ -x "$c" ] && TERSER="$c" && break
done

if [ -n "$TERSER" ]; then
  # split head / script / tail so only the JS is minified
  awk '/^<script>$/{f=1; print; next} /^<\/script>$/{f=0} !f' "$RAW" > /tmp/_head_tail.txt
  sed -n '/^<script>$/,/^<\/script>$/p' "$RAW" | sed '1d;$d' > /tmp/_game.js
  "$TERSER" /tmp/_game.js -c -m --ecma 2020 -o /tmp/_game.min.js
  { sed -n '1,/^<script>$/p' "$RAW"; cat /tmp/_game.min.js; sed -n '/^<\/script>$/,$p' "$RAW"; } > index.html
else
  cp "$RAW" index.html
  echo "note: terser not found — emitted unminified index.html"
fi
rm -f "$RAW" /tmp/_head_tail.txt /tmp/_game.js /tmp/_game.min.js
printf 'built index.html: %s bytes (%s gz)\n' "$(wc -c < index.html)" "$(gzip -c index.html | wc -c)"
