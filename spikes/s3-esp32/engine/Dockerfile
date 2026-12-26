# Motor ESP32 en WebAssembly: esp32sim (MIT), fijado por commit, más nuestra placa `learn` y sus funciones (add/).
# Sale /out/{esp32sim.wasm,jit.mjs,LICENSE,esp32_rev300_rom.elf,version.txt}.
FROM rust:1-slim-bookworm AS build
ARG SHA=df873fe5de8746952d4bb556fe1c7d1fa2d6b2dc
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates curl unzip python3 && rm -rf /var/lib/apt/lists/*
RUN rustup target add wasm32-unknown-unknown
RUN git init -q /src && cd /src && git remote add origin https://github.com/mikroverk/esp32sim && git fetch -q --depth 1 origin $SHA && git checkout -q FETCH_HEAD && test "$(git rev-parse HEAD)" = $SHA
WORKDIR /src
RUN tools/fetch-rom-elfs.sh /tmp/rom
COPY add/learn_board.rs esp32/src/board/learn.rs
COPY add/learn_api.rs wasm/src/learn.rs
COPY add/learn.patch /tmp/learn.patch
RUN git apply --stat --apply /tmp/learn.patch
RUN CARGO_BUILD_JOBS=3 nice -n 10 tools/wasm-build.sh
RUN mkdir /out && cp /tmp/rom/esp32_rev300_rom.elf web/wasm/esp32sim.wasm web/wasm/jit.mjs LICENSE /out/ && rustc --version > /out/version.txt && echo $SHA >> /out/version.txt
FROM scratch
COPY --from=build /out /
