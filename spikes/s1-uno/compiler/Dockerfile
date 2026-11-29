FROM debian:12-slim
ARG CLI=1.6.0
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && rm -rf /var/lib/apt/lists/*
RUN set -e; cd /tmp; B=https://github.com/arduino/arduino-cli/releases/download/v$CLI; F=arduino-cli_${CLI}_Linux_64bit.tar.gz; \
    curl -fsSLO $B/$F; curl -fsSLO $B/${CLI}-checksums.txt; grep " $F\$" ${CLI}-checksums.txt | sha256sum -c -; \
    tar -xzf $F -C /usr/local/bin arduino-cli; rm -f $F
RUN useradd -m builder
USER builder
RUN arduino-cli core update-index && arduino-cli core install arduino:avr && arduino-cli lib install Servo && arduino-cli core list && arduino-cli lib list
