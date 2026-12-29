FROM node:26-bookworm-slim AS node

FROM debian:12-slim
ARG CLI=1.6.0
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl libstdc++6 libatomic1 && rm -rf /var/lib/apt/lists/*
RUN set -e; cd /tmp; B=https://github.com/arduino/arduino-cli/releases/download/v$CLI; F=arduino-cli_${CLI}_Linux_64bit.tar.gz; \
    curl -fsSLO $B/$F; curl -fsSLO $B/${CLI}-checksums.txt; grep " $F\$" ${CLI}-checksums.txt | sha256sum -c -; \
    tar -xzf $F -C /usr/local/bin arduino-cli; rm -f $F
RUN useradd -m builder
USER builder
RUN arduino-cli core update-index && arduino-cli core install arduino:avr@1.8.8 && arduino-cli lib install --no-deps Servo@1.3.0 'DHT sensor library@1.4.7' 'Adafruit Unified Sensor@1.2.0' && rm -rf ~/.arduino15/staging
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY src/*.ts /app/
# Deja el núcleo ya compilado: el servicio se duerme cuando nadie lo usa, y así despierta en un segundo.
WORKDIR /app
RUN node prepare.ts && rm -rf /tmp/puesto-* /tmp/descargas ~/.cache
EXPOSE 8787
HEALTHCHECK --interval=30s --start-period=60s CMD curl -fs ${SOCKET:+--unix-socket $SOCKET} http://127.0.0.1:8787/api/salud || exit 1
CMD ["node", "server.ts"]
