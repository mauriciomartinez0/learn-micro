# Prueba S3: ESP32 en el navegador

Código de prueba, no la app. Resultado y decisión: `docs/adr/0003-motor-esp32.md`.

Necesita Docker, y `npm install` en `spikes/s1-uno` (de ahí salen esbuild y puppeteer para `measure.mjs`).

```sh
docker build -t lm-s3-compiler compiler      # arduino-cli y núcleo ESP32: 7,2 GB, unos 8 minutos
npm run engine                               # esp32sim + nuestra placa -> build/engine
npm run compile                              # sketches/ -> build/, sin red
npm test                                     # 7 pruebas con la CPU normal
CPI=12 npm test                              # las mismas con la CPU a 1/12
node measure.mjs                             # en Chrome
node src/speed.mjs sinpausa                  # velocidad en Node
```

- `../../tools/esp32-engine`: cómo se construye el motor, y en `add/` lo que añadimos a esp32sim.
- `src/esp32.mjs`: envoltura. La de la app es `packages/sim/src/esp32.ts`.
- La ROM (`esp32_rev300_rom.elf`, Apache-2.0) la descarga el guion del propio esp32sim.
