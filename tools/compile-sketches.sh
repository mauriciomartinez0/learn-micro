#!/bin/bash
# Compila sin red cada .ino de las lecciones y de las pruebas, y deja el resultado a su lado: .hex en el Uno, .bin en el ESP32.
# Con un texto, solo los que lo tengan en su ruta: tools/compile-sketches.sh piezas
# Imágenes: docker build -t lm-s1-compiler spikes/s1-uno/compiler; npm run compiler -- esp32
set -euo pipefail
cd "$(dirname "$0")/.."
find packages -name node_modules -prune -o -name '*.ino' -path "*${1:-}*" -print | while read -r ino; do
  n=$(basename "$ino" .ino)
  case $ino in
    *esp32*) image=learn-micro-compiler-esp32 fqbn=esp32:esp32:esp32 ext=bin ;;
    *) image=lm-s1-compiler fqbn=arduino:avr:uno ext=hex ;;
  esac
  docker run --rm --network none --memory 1536m --cpus 2 --pids-limit 256 --cap-drop ALL --security-opt no-new-privileges \
    -v "$PWD/$ino:/src/$n/$n.ino:ro" "$image" \
    sh -c "arduino-cli compile -b $fqbn --build-path /tmp/o /src/$n >/tmp/log 2>&1 || { cat /tmp/log >&2; exit 1; }; cat /tmp/o/$n.ino.$ext" \
    < /dev/null > "$ino.tmp"
  mv "$ino.tmp" "${ino%.ino}.$ext"
  echo "$ino"
done
