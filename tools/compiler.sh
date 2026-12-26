#!/bin/bash
# Construye y arranca el compilador en http://127.0.0.1:8787. Para pararlo: docker stop learn-micro-compiler
set -euo pipefail
cd "$(dirname "$0")/.."
docker build -q -t learn-micro-compiler apps/compiler
docker rm -f learn-micro-compiler >/dev/null 2>&1 || true
# El código de los estudiantes no es de fiar: sin permisos, sin escribir en disco y con límites.
docker run -d --name learn-micro-compiler --init -p 127.0.0.1:8787:8787 \
  --read-only --tmpfs /tmp:size=256m,mode=1777 --cap-drop ALL --security-opt no-new-privileges \
  --memory 768m --memory-swap 768m --cpus 2 --pids-limit 128 learn-micro-compiler >/dev/null
for _ in $(seq 60); do
  curl -fs http://127.0.0.1:8787/api/salud >/dev/null 2>&1 && { echo "compilador listo en http://127.0.0.1:8787"; exit 0; }
  sleep 1
done
docker logs --tail 20 learn-micro-compiler >&2; exit 1
