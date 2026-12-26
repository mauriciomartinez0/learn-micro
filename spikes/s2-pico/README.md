# S2: MicroPython en la Pico, en el navegador

Resultado en `docs/adr/0002-motor-pico.md`. Es código de prueba, no la app.

    npm install --ignore-scripts
    npm run firmware       # MicroPython de micropython.org y el arranque de rp2040js, a public/
    npm test               # SLOW=8 npm test prueba con la CPU a 1/8
    node measure.mjs       # en Chrome; usa esbuild y puppeteer-core de ../s1-uno
