#!/usr/bin/env bash
# Construye el motor del ESP32 en Docker y lo deja en packages/sim/firmware/esp32, o en la carpeta que se indique.
# Solo hace falta para cambiar de versión: el resultado ya está en el repositorio.
set -euo pipefail
out=$(realpath -m "${1:-$(dirname "$0")/../../packages/sim/firmware/esp32}")
cd "$(dirname "$0")"
DOCKER_BUILDKIT=1 docker build --progress=plain -o "$out" .
node strip.mjs "$out/esp32sim.wasm"
# La app lleva su propia versión de este archivo, dentro de packages/sim/src/esp32.ts. El spike sí lo usa.
[ -n "${1:-}" ] || rm -f "$out/jit.mjs"
