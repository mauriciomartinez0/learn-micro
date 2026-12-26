#!/usr/bin/env bash
# Compila un sketch de sketches/ para el ESP32 clásico, sin red. Uso: ./compile.sh parpadeo
set -euo pipefail
cd "$(dirname "$0")"
name=$1; out="$PWD/build/$name"; mkdir -p "$out" "$PWD/build/cache"; chmod 777 "$out" "$PWD/build/cache"
docker run --rm --pull never --network none --cap-drop ALL --security-opt no-new-privileges --cpus 3 --memory 2g \
  -v "$PWD/sketches/$name:/in/$name:ro" -v "$out:/out" -v "$PWD/build/cache:/cache" \
  lm-s3-compiler arduino-cli compile --fqbn esp32:esp32:esp32 --jobs 3 --build-path "/cache/$name" --output-dir /out "/in/$name"
