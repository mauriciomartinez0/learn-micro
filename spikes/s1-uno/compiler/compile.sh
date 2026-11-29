#!/bin/bash
# Compila cada sketch sin red y deja los .hex en public/hex
set -e
cd "$(dirname "$0")/.."
for d in sketches/*/; do
  n=$(basename "$d")
  docker run --rm --network none --memory 512m --cpus 1 --pids-limit 256 --cap-drop ALL --security-opt no-new-privileges \
    -v "$PWD/sketches/$n:/src/$n:ro" lm-s1-compiler \
    sh -c "arduino-cli compile -b arduino:avr:uno --output-dir /tmp/o /src/$n >/tmp/log 2>&1 || { cat /tmp/log >&2; exit 1; }; tail -2 /tmp/log >&2; cat /tmp/o/$n.ino.hex" > "public/hex/$n.hex"
done
