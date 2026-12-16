#!/bin/sh
# Rebuilds the sample photos, the no-key demo and the README images.
# Needs python3 with Pillow and numpy, node with the dev dependencies, and ffmpeg.
set -e
B=${TMPDIR:-/tmp}/overshoulder-build
rm -rf "$B"; mkdir -p "$B"
python3 tools/screens.py "$B/screens"
node tools/render-svg.mjs "$B/screens"
python3 tools/photosim.py "$B/screens" "$B/photos"
python3 tools/make-demo.py "$B/photos" demo
node tools/mockups.mjs "$B/mock"
node tools/social.mjs "$B/mock" docs/img
for f in router-1 router-2 router-3 router-4 tv-1 tv-2 tv-3 tv-4; do cp "$B/mock/$f.png" docs/img/; done
echo "Frames for the GIF are in $B/mock/gif (see docs/DEMO-VIDEO.md for the ffmpeg line)."
