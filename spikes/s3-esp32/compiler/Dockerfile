# Prueba S3: compila sketches de Arduino para el ESP32 clásico (DevKit V1), con el núcleo oficial de Espressif.
FROM debian:12-slim
ARG CLI=1.6.0
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl python3 libusb-1.0-0 && rm -rf /var/lib/apt/lists/*
RUN set -e; cd /tmp; B=https://github.com/arduino/arduino-cli/releases/download/v$CLI; F=arduino-cli_${CLI}_Linux_64bit.tar.gz; \
    curl -fsSLO $B/$F; curl -fsSLO $B/${CLI}-checksums.txt; grep " $F\$" ${CLI}-checksums.txt | sha256sum -c -; \
    tar -xzf $F -C /usr/local/bin arduino-cli; rm -f $F
RUN useradd -m builder
USER builder
ENV ARDUINO_BOARD_MANAGER_ADDITIONAL_URLS=https://espressif.github.io/arduino-esp32/package_esp32_index.json ARDUINO_NETWORK_CONNECTION_TIMEOUT=900s
RUN arduino-cli core update-index && arduino-cli core install esp32:esp32 && arduino-cli core list && rm -rf ~/.arduino15/staging && du -sh ~/.arduino15
