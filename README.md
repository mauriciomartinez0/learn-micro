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

| Tu primer LED, en 3D | El carro que sigue la línea |
|---|---|
| ![Circuito de un LED en 3D, encendido](docs/img/led-3d.png) | ![El carro sigue la línea negra hasta la meta](docs/img/carro.gif) |

## Cómo funciona

| Placa | Qué se ejecuta | Con qué |
|---|---|---|
| Arduino Uno | El programa ya compilado (`.hex`) | [avr8js](https://github.com/wokwi/avr8js) |
| ESP32 | El programa ya compilado, desde la memoria de arranque del chip | [esp32sim](docs/adr/0003-motor-esp32.md), en WebAssembly |
| Raspberry Pi Pico | MicroPython oficial, sin cambios | [rp2040js](https://github.com/wokwi/rp2040js) |

```mermaid
flowchart LR
  subgraph N [Navegador]
    P[Página y lecciones] --> R[Reglas eléctricas]
    P <--> M[Placa simulada, en su propio hilo]
    M <--> C[Piezas, sensores y carro]
    P --> G[(Progreso y copia sin internet)]
  end
  P -. solo si cambias el código de Arduino o ESP32 .-> S[Compilador, en su propio servicio]
  S -.-> M
```

### Decisiones

- **Reglas en vez de voltajes.** La electricidad se revisa con reglas sobre las conexiones. Así el aviso dice qué cable cambiar, y solo se muestran números cuando se pueden calcular bien.
- **Programas ya compilados.** Los de cada lección viajan con la página: una clase puede trabajar aunque el compilador o el internet fallen.
- **Código ajeno, encerrado.** El código de los estudiantes se compila en el servidor, pero nunca se ejecuta allí: corre en la placa simulada de su navegador. Cada compilador vive en su propio contenedor, sin claves ni dirección pública, con límites de tiempo, memoria y procesador. En local, además, no tiene red ni puede escribir en el disco. Si toda una clase pide el mismo programa, lo compila una sola vez.
- **Pagar solo cuando se usa.** Los compiladores se duermen a los pocos minutos sin uso y despiertan cuando alguien empieza a cambiar el código. El núcleo de cada placa ya va compilado dentro de la imagen, así que arrancan en un segundo.
- **Sin cuentas.** El progreso se queda en el navegador de cada estudiante, y no se piden datos personales.
- **Lo pesado, solo si se usa.** La primera visita guarda cerca de 1 MB. El ESP32, que pesa el triple, se guarda al abrir una de sus lecciones.

### Carpetas

```
apps/web               La página (React, TypeScript, Vite, three.js)
apps/compiler          Compila el código que cambia el estudiante (arduino-cli en Docker)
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

Son 162 pruebas de reglas, placas y lecciones, y 122 recorridos en Chrome. Cada lección se arma y se ejecuta como lo haría un estudiante, también con los errores más comunes: cables cruzados, piezas al revés o una tierra que falta.

## Límites

- Cambiar el código de Arduino o ESP32 necesita internet, y el del ESP32 tarda unos segundos en compilar. Las lecciones, sus programas y la Pico funcionan también sin conexión.
- El progreso se guarda en el navegador. Para llevarlo a otro equipo se exporta un archivo.
- Una simulación no reemplaza al montaje real: ayuda a llegar mejor preparado.

## Más

- [Plan técnico](docs/PLAN.md) y [estado del proyecto](docs/ESTADO.md)
- [Licencias de terceros](apps/web/public/licencias.txt)
