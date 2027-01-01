#!/bin/bash
# Construye y arranca el compilador de una placa, sin red: solo se le habla por un socket en .run/.
# Uso: npm run compiler [-- esp32]. Para pararlo: docker stop learn-micro-compiler[-esp32]
# La primera vez, el del ESP32 descarga unos 2 GB y tarda varios minutos; la imagen final ocupa menos de 1,5 GB.
set -euo pipefail
cd "$(dirname "$0")/.."
case ${1:-uno} in
  uno) name=learn-micro-compiler; file=Dockerfile; socket=compilador; memory=768m; cpus=2 ;;
  esp32) name=learn-micro-compiler-esp32; file=Dockerfile.esp32; socket=compilador-esp32; memory=1536m; cpus=3 ;;
  *) echo "placa desconocida: $1 (uno o esp32)" >&2; exit 2 ;;
esac
# En GitHub la imagen ya viene hecha: SIN_CONSTRUIR=1.
[ -n "${SIN_CONSTRUIR:-}" ] || docker build -q -t "$name" -f "apps/compiler/$file" apps/compiler
docker rm -f "$name" >/dev/null 2>&1 || true
mkdir -p .run && chmod 777 .run
# El código de los estudiantes no es de fiar: sin red, sin permisos, sin escribir en disco y con límites.
docker run -d --name "$name" --init --network none \
  -v "$PWD/.run:/run/compilador" -e "SOCKET=/run/compilador/$socket.sock" \
  --read-only --tmpfs /tmp:size=256m,mode=1777 --cap-drop ALL --security-opt no-new-privileges \
  --memory "$memory" --memory-swap "$memory" --cpus "$cpus" --pids-limit 128 "$name" >/dev/null
for _ in $(seq 120); do
  curl -fs --unix-socket ".run/$socket.sock" http://localhost/api/salud >/dev/null 2>&1 && { echo "compilador listo"; exit 0; }
  sleep 1
done
docker logs --tail 20 "$name" >&2; exit 1
