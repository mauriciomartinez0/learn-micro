#!/bin/bash
# Compila sin red cada .ino de las lecciones y de las pruebas, y deja el .hex a su lado.
# Imagen: docker build -t lm-s1-compiler spikes/s1-uno/compiler
set -euo pipefail
cd "$(dirname "$0")/.."
find packages -name node_modules -prune -o -name '*.ino' -print | while read -r ino; do
  n=$(basename "$ino" .ino)
  docker run --rm --network none --memory 512m --cpus 1 --pids-limit 256 --cap-drop ALL --security-opt no-new-privileges \
    -v "$PWD/$ino:/src/$n/$n.ino:ro" lm-s1-compiler \
    sh -c "arduino-cli compile -b arduino:avr:uno --output-dir /tmp/o /src/$n >/tmp/log 2>&1 || { cat /tmp/log >&2; exit 1; }; cat /tmp/o/$n.ino.hex" \
    < /dev/null > "$ino.tmp"
  mv "$ino.tmp" "${ino%.ino}.hex"
  echo "$ino"
done
