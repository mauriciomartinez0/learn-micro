# Archivos de las placas

La página los descarga solo al abrir una lección de esa placa. Aquí están también las licencias de lo que llevan los programas ya compilados.

## Arduino Uno

No hay archivos de la placa. Los programas ya compilados (`.hex` de las lecciones) incluyen:
- El núcleo de Arduino para AVR 1.8.8 y la librería Servo 1.3.0, LGPL-2.1: https://github.com/arduino/ArduinoCore-avr y https://github.com/arduino-libraries/Servo
- **DHT sensor library 1.4.7**: MIT (texto más abajo), Copyright (c) 2020 Adafruit Industries. https://github.com/adafruit/DHT-sensor-library
- **Adafruit Unified Sensor 1.2.0**: Apache-2.0. https://github.com/adafruit/Adafruit_Sensor

## ESP32 (`esp32/`)

| Archivo | Qué es | Versión | Licencia |
|---|---|---|---|
| `esp32sim.wasm` | Motor esp32sim **con cambios nuestros** (`tools/esp32-engine/add`) | v0.5.0, commit en `version.txt` | MIT, en `esp32/LICENSE` |
| `esp32_rev300_rom.elf` | ROM del chip, publicada por Espressif (`esp-rom-elfs`) | rev. 3.0 | Apache-2.0 |
| `bootloader.bin`, `partitions.bin` | Arranque y reparto de la memoria, iguales para todos los programas | arduino-esp32 4.0.0 | Apache-2.0 (ESP-IDF) |

- Para cambiar de versión: `tools/esp32-engine/build.sh`. El arranque y las particiones salen de compilar cualquier programa con el núcleo oficial.
- Los programas ya compilados (`.bin` de las lecciones) incluyen el núcleo de Arduino para ESP32, LGPL-2.1: https://github.com/espressif/arduino-esp32/tree/4.0.0
- Apache-2.0: https://www.apache.org/licenses/LICENSE-2.0

## Raspberry Pi Pico

No están modificados.

| Archivo | Qué es | Versión |
|---|---|---|
| `micropython.bin` | MicroPython oficial, sacado de su `.uf2` | v1.29.0 (2026-08-24) |
| `bootrom.bin` | Arranque de la RP2040, el que trae la demostración de rp2040js | rp2040js v1.4.4 |

Para cambiar de versión: `node tools/pico-firmware.mjs`.

### Licencias
- **MicroPython:** MIT, Copyright (c) 2013-2026 Damien P. George. Incluye pico-sdk (BSD-3, Raspberry Pi), TinyUSB (MIT), littlefs (BSD-3) y
  otros; la lista está en https://github.com/micropython/micropython/blob/v1.29.0/LICENSE
- **Arranque de la RP2040:** BSD-3, Copyright (c) 2020 Raspberry Pi (Trading) Ltd. https://github.com/raspberrypi/pico-bootrom-rp2040
  Sus rutinas de coma flotante (`mufplib`) tienen licencia aparte: **revisarla antes de un uso comercial.**

#### MIT
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE
OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

#### BSD-3
Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the
   documentation and/or other materials provided with the distribution.
3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this
   software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO,
THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR
CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO,
PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF
LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE,
EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
