# Learn Micro

**Arma circuitos sin quemar nada.** Un simulador de electrónica y programación que corre en el navegador: conectas las piezas, escribes el código y miras cómo responde la placa.

**Pruébalo: [learn-micro.up.railway.app](https://learn-micro.up.railway.app)**. No pide cuenta ni instalar nada.

![Página de inicio: cuatro placas y «Sigue donde quedaste»](docs/img/inicio.png)

## Qué trae

- **25 lecciones** en español, para estudiantes de 10 y 11: 8 de Arduino Uno, 6 de ESP32, 6 de Raspberry Pi Pico y 5 de Robótica, que terminan con un carro que sigue una línea.
- **El programa corre de verdad.** No es una animación: el navegador ejecuta el mismo programa que iría a la placa.
- **Avisa antes de quemar.** Reconoce un LED sin resistencia, una pieza al revés, un cable a tierra que falta o un cortocircuito, y explica cómo arreglarlo.
- **2D y 3D.** El mismo circuito se puede girar y mirar de cerca, con el nombre de cada parte.
- **Biblioteca de componentes:** diez piezas con sus pines, datos y programas de ejemplo.
- **Funciona sin internet** después de la primera visita, y se puede instalar como una aplicación.
- **Teclado, celular y modo oscuro.**

| Un LED, en 3D | El carro que sigue la línea |
|---|---|
| ![Circuito de un LED en 3D, encendido](docs/img/led-3d.png) | ![El carro sigue la línea negra hasta la meta](docs/img/carro.gif) |

## Cómo funciona

| Placa | Qué se ejecuta | Con qué |
|---|---|---|
| Arduino Uno | El programa ya compilado (`.hex`) | [avr8js](https://github.com/wokwi/avr8js) |
| ESP32 | El programa ya compilado, desde la memoria de arranque del chip | [esp32sim](docs/adr/0003-motor-esp32.md), en WebAssembly |
| Raspberry Pi Pico | MicroPython oficial, sin cambios | [rp2040js](https://github.com/wokwi/rp2040js) |

Cada placa corre en un hilo aparte para no trabar la página. La electricidad se revisa con reglas sobre las conexiones, no con un simulador de voltajes: por eso solo muestra números cuando puede calcularlos bien.

```
apps/web               La página (React, TypeScript, Vite, three.js)
apps/compiler          Compila el código que cambia el estudiante (arduino-cli en Docker, sin red)
packages/core-circuit  Conexiones, reglas eléctricas y pista del carro
packages/sim           Las tres placas y las piezas simuladas
packages/lessons       Lecciones, componentes y sus programas
tests/e2e              Recorridos completos en Chrome
```

## Usarlo en tu equipo

Necesitas Node 26.

```bash
npm install
npm run dev
```

Los programas de las lecciones ya vienen compilados. Para cambiar el código de Arduino o ESP32 hace falta Docker y arrancar su compilador. La Pico no lo necesita.

```bash
npm run compiler            # Arduino Uno
npm run compiler -- esp32   # ESP32: la primera vez descarga unos 2 GB
```

## Pruebas

```bash
npm test           # Reglas eléctricas, placas, lecciones y componentes
npm run test:e2e   # Recorridos en Chrome; antes, arrancar los dos compiladores
```

Cada lección tiene pruebas que arman su circuito y corren su programa, también con los errores más comunes.

## Límites

- En la página publicada, el código cambiado de Arduino y ESP32 todavía no se puede compilar: ese servicio no está publicado. Las lecciones, sus programas y la Pico sí funcionan completos.
- El progreso se guarda en el navegador. Para llevarlo a otro equipo se exporta un archivo.
- Una simulación no reemplaza al montaje real: ayuda a llegar mejor preparado.

## Más

- [Plan técnico](docs/PLAN.md) y [estado del proyecto](docs/ESTADO.md)
- [Licencias de terceros](apps/web/public/licencias.txt)
