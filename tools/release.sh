#!/bin/sh
# usage: tools/release.sh [list of private terms]
# Builds the .pbw without its source map (it contains local paths) and runs the check for private data.
set -e
rm -rf build
pebble build
# Seen in the emulator: with 65 kB the watch hangs at launch, 57 kB is fine.
size=$(wc -c < build/mods/emery/mc.xsa)
[ "$size" -lt 61440 ] || { echo "Alloy app too large: $size bytes"; exit 1; }
zip -q -d build/*.pbw '*.map' || true
"$(dirname "$0")/check-private.sh" "$@"
