#!/usr/bin/env bash
# Moves the store from public/shoppreview to the main address (Next.js site on Vercel).
# Only moves files; next.config.ts sees the move on the next build and sends "/" to the store.
# Stops at the first problem. Safe to run twice: the second run finds nothing to do.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
P=public; S=public/shoppreview
if [ ! -f "$S/shop.html" ]; then echo "No store in $S (already launched?). Nothing to do."; exit 0; fi
grep -q 'storeLive' next.config.ts || { echo "STOP: next.config.ts does not have the store block"; exit 1; }
SKIP=" index.html favicon.ico 404.html "
for item in $(ls -A "$S"); do
  case "$SKIP" in *" $item "*) continue;; esac
  if [ -e "$P/$item" ]; then echo "STOP: $P/$item already exists, nothing was moved"; exit 1; fi
done
[ -e "$P/home.html" ] && { echo "STOP: $P/home.html already exists"; exit 1; }
for item in $(ls -A "$S"); do
  case "$SKIP" in *" $item "*) continue;; esac
  cp -R "$S/$item" "$P/$item"
done
cp "$S/index.html" "$P/home.html"
for f in home shop story talk journal; do
  sed -i 's#<!--PREVIEW-->.*<!--/PREVIEW-->##; s#href="index.html"#href="/"#g' "$P/$f.html"
done
rm -rf "$S"
echo "Launched: the store is at the main address after Vercel's next build."
