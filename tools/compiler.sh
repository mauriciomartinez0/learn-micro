#!/bin/bash
# Construye y arranca el compilador, sin red: solo se le habla por .run/compilador.sock. Para pararlo: docker stop learn-micro-compiler
set -euo pipefail
cd "$(dirname "$0")/.."
docker build -q -t learn-micro-compiler apps/compiler
docker rm -f learn-micro-compiler >/dev/null 2>&1 || true
mkdir -p .run && chmod 777 .run
# El código de los estudiantes no es de fiar: sin red, sin permisos, sin escribir en disco y con límites.
docker run -d --name learn-micro-compiler --init --network none \
  -v "$PWD/.run:/run/compilador" -e SOCKET=/run/compilador/compilador.sock \
  --read-only --tmpfs /tmp:size=256m,mode=1777 --cap-drop ALL --security-opt no-new-privileges \
  --memory 768m --memory-swap 768m --cpus 2 --pids-limit 128 learn-micro-compiler >/dev/null
for _ in $(seq 60); do
  curl -fs --unix-socket .run/compilador.sock http://localhost/api/salud >/dev/null 2>&1 && { echo "compilador listo"; exit 0; }
  sleep 1
done
docker logs --tail 20 learn-micro-compiler >&2; exit 1
