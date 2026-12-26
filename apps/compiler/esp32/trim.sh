#!/bin/bash
# Deja solo lo que hace falta para el ESP32 clásico: de 7,2 GB a unos 700 MB. Corre al construir la imagen.
set -euo pipefail
cd ~/.arduino15/packages/esp32
P=hardware/esp32/$1; LIBS=tools/esp32-libs/$1; GCC=$(echo tools/esp-x32/*)

# arduino-cli exige que las herramientas declaradas existan, pero no mira dentro.
for t in tools/{esp-rv32,riscv32-esp-elf-gdb,xtensa-esp-elf-gdb,openocd-esp32,mkspiffs,mklittlefs,esptool_py} tools/esp32?*-libs; do
  for v in "$t"/*; do rm -rf "$v"; mkdir "$v"; done
done
rm -rf "$GCC"/{share,picolibc} "$GCC"/bin/xtensa-esp32s*
find "$GCC" -type d \( -name esp32s2 -o -name esp32s3 \) -prune -exec rm -rf {} +
"$GCC"/bin/xtensa-esp32-elf-strip --strip-debug "$LIBS"/lib/*.a

find "$P/variants" -mindepth 1 -maxdepth 1 ! -name esp32 -exec rm -rf {} +
rm -rf "$P"/libraries/* "$P"/tools/*.exe "$P"/tools/ide-debug
grep -E '^(menu|esp32)\.' "$P/boards.txt" > /tmp/boards.txt && cp /tmp/boards.txt "$P/boards.txt"
# Ni mapa de memoria ni tabla de símbolos: tardan más que enlazar.
sed -i 's|"-Wl,--Map={build.path}/{build.project_name}.map" ||' "$P/platform.txt"
sed -i 's|-Wl,--cref||' "$LIBS/flags/ld_flags"
! grep -q -- '--Map=' "$P/platform.txt" && ! grep -q -- '--cref' "$LIBS/flags/ld_flags"
cp /tmp/platform.local.txt "$P/"
du -sh ~/.arduino15
