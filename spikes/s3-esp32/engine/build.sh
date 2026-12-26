#!/usr/bin/env bash
# Construye el motor y lo deja en build/engine/.
set -euo pipefail
cd "$(dirname "$0")/.."
DOCKER_BUILDKIT=1 docker build --progress=plain -o build/engine engine
