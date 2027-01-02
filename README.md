<div align="center">

<img src="apps/web/public/logo.svg" alt="" width="84">

# Learn Micro

**Arma circuitos sin quemar nada.**

Un simulador de electrónica y programación que corre en el navegador.<br>
Conectas las piezas, escribes el código y miras cómo responde la placa.

### [Abrir Learn Micro →](https://learn-micro.up.railway.app)

Gratis, en español, sin cuenta y sin instalar nada.

[Lecciones](#lecciones) · [Cómo funciona](#cómo-funciona) · [Retos técnicos](#retos-técnicos) · [Usarlo en tu equipo](#usarlo-en-tu-equipo) · [In English](#in-english)

<img src="docs/img/demo.gif" alt="Se conecta un LED sin resistencia y el simulador avisa. Al corregirlo, el LED parpadea, y luego se ve el mismo circuito en 3D" width="900">

</div>

## Por qué existe

Aprender electrónica tiene dos barreras: conseguir las piezas y el miedo a dañarlas. Learn Micro quita las dos. Está hecho para estudiantes de grado 10 y 11: pueden equivocarse todas las veces que quieran, y cada error explica qué pasó y cómo arreglarlo.

No es una animación. El navegador ejecuta **el mismo programa que iría a la placa real**: si el código está mal, el LED no enciende.

## Qué puedes hacer

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/img/aviso.png" alt="Aviso «Falta una resistencia», con el LED señalado y un botón «Muéstrame cómo»"><br>
<strong>Equivocarte sin miedo.</strong> Reconoce un LED sin resistencia, una pieza al revés, una tierra que falta o un cortocircuito. Detiene todo, señala dónde está el problema y te lleva al paso que lo arregla.
</td>
<td width="50%" valign="top">
<img src="docs/img/led-3d.png" alt="El circuito de un LED visto en 3D, con los pasos de la lección al lado"><br>
<strong>Verlo en 3D.</strong> El mismo circuito se gira y se mira de cerca. Al pasar el cursor, cada pin, agujero, cable y pieza dice qué es y para qué sirve. También se puede armar desde ahí.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/img/carro.gif" alt="Un carro amarillo sigue una línea negra hasta la meta"><br>
<strong>Programar un carro.</strong> La ruta de Robótica termina en una pista: el carro avanza, esquiva cajas que tú mueves y sigue una línea, con los sensores que conectaste.
</td>
<td width="50%" valign="top">
<img src="docs/img/componentes.png" alt="Ficha del sensor HC-SR04 con el nombre de cada pata y su tabla de pines"><br>
<strong>Consultar cada pieza.</strong> Diez componentes con sus pines, sus datos y un programa de ejemplo listo para copiar.
</td>
</tr>
</table>

Y además:

- **Cambia el código** en un editor con colores. Los errores salen en español y con su línea.
- **Funciona sin internet** después de la primera visita, y se instala como una aplicación.
- **Se maneja con ratón, dedo o teclado**, con modo claro y oscuro.
- **No pide datos personales.** El progreso se queda en tu navegador y se puede exportar a un archivo.

<div align="center">
<img src="docs/img/movil.png" alt="Learn Micro en el celular: inicio, un LED encendido y el carro en la pista, estos dos en modo oscuro" width="760">
</div>

## Lecciones

Son 25 y están todas abiertas: puedes empezar por la que quieras.

| | Arduino Uno | ESP32 | Raspberry Pi Pico | Robótica |
|:-:|---|---|---|---|
| | *Arduino (C++)* | *Arduino (C++)* | *MicroPython* | *Arduino (C++)* |
| 01 | [Conoce tu placa](https://learn-micro.up.railway.app/#/uno-01) | [Conoce tu placa](https://learn-micro.up.railway.app/#/esp32-01) | [Conoce tu placa](https://learn-micro.up.railway.app/#/pico-01) | [Sensor de reversa](https://learn-micro.up.railway.app/#/robot-01) |
| 02 | [Haz que un LED parpadee](https://learn-micro.up.railway.app/#/uno-02) | [LED en el GPIO 23](https://learn-micro.up.railway.app/#/esp32-02) | [LED en GP15](https://learn-micro.up.railway.app/#/pico-02) | [Barrera que se abre sola](https://learn-micro.up.railway.app/#/robot-02) |
| 03 | [Semáforo con tres LED](https://learn-micro.up.railway.app/#/uno-03) | [Enciende y apaga con un botón](https://learn-micro.up.railway.app/#/esp32-03) | [Botón que enciende](https://learn-micro.up.railway.app/#/pico-03) | [Un carro que avanza y gira](https://learn-micro.up.railway.app/#/robot-03) |
| 04 | [Botón que enciende](https://learn-micro.up.railway.app/#/uno-04) | [Perilla y brillo](https://learn-micro.up.railway.app/#/esp32-04) | [Perilla y brillo](https://learn-micro.up.railway.app/#/pico-04) | [Robot que esquiva](https://learn-micro.up.railway.app/#/robot-04) |
| 05 | [Perilla y brillo](https://learn-micro.up.railway.app/#/uno-05) | [Mide una distancia](https://learn-micro.up.railway.app/#/esp32-05) | [Mueve un servo](https://learn-micro.up.railway.app/#/pico-05) | [Sigue la línea](https://learn-micro.up.railway.app/#/robot-05) |
| 06 | [Mide una distancia](https://learn-micro.up.railway.app/#/uno-06) | [Alarma de calor](https://learn-micro.up.railway.app/#/esp32-06) | [Temperatura y humedad](https://learn-micro.up.railway.app/#/pico-06) | |
| 07 | [Mueve un servo](https://learn-micro.up.railway.app/#/uno-07) | | | |
| 08 | [Temperatura y humedad](https://learn-micro.up.railway.app/#/uno-08) | | | |

**Piezas:** LED, resistencia, botón, potenciómetro, sensor de distancia HC-SR04, servo SG90, sensor de temperatura DHT11, sensor de línea TCRT5000, zumbador y controlador de motores L298N.

## Cómo funciona

Al tocar **Ejecutar**, primero se revisa el circuito y después corre el programa:

```mermaid
flowchart TD
  A([Ejecutar]) --> B{{¿El circuito es seguro?}}
  B -- No --> C[Señala el error y cómo arreglarlo]
  B -- Sí --> D{{¿Cambiaste código de Arduino o ESP32?}}
  D -- Sí --> E[Se compila en el servidor]
  D -- No --> F[La placa simulada ejecuta el programa]
  E --> F
```

Cada placa usa un motor distinto, en su propio hilo para que la página no se trabe:

| Placa | Qué se ejecuta | Motor |
|---|---|---|
| Arduino Uno | El programa compilado (`.hex`) | [avr8js](https://github.com/wokwi/avr8js) |
| ESP32 | El programa compilado, desde la memoria de arranque del chip | [esp32sim](docs/adr/0003-motor-esp32.md) en WebAssembly, con [cambios propios](tools/esp32-engine/add) |
| Raspberry Pi Pico | MicroPython oficial, sin modificar | [rp2040js](https://github.com/wokwi/rp2040js) |

La página y los dos compiladores son tres servicios en Railway. Los compiladores no tienen dirección pública: solo se llega a ellos a través de la página.

## Retos técnicos

| Problema | Solución | Resultado |
|---|---|---|
| Un programa sin pausas para el ESP32 corría al 14 % de la velocidad real. | La placa simulada hace menos operaciones por segundo, pero su reloj va en hora. | Va a tiempo real, y `delay`, los pulsos y los sensores miden bien. |
| El circuito tiene que decir *qué* está mal, no solo calcular voltajes. | Reglas sobre las conexiones, en lugar de un simulador eléctrico completo. | El aviso nombra la pieza, la columna y el cable que hay que cambiar. |
| El código de un desconocido es un riesgo. | En el servidor solo se compila, en contenedores sin claves y con límites de tiempo, memoria y procesador. Se ejecuta en el navegador de quien lo escribió. | El servidor nunca ejecuta programas de los estudiantes. |
| Mantener dos compiladores encendidos cuesta dinero. | Duermen sin uso y despiertan al abrir una lección. Lo más pesado ya va compilado en la imagen. | Dormidos, responden en unos 6 s (Uno) y 11 s (ESP32). Despiertos, en 1 a 1,5 s y en 4,5 a 7 s. |
| El internet de un colegio falla. | Los programas de las lecciones viajan compilados y la página se guarda en el equipo. | La primera visita guarda cerca de 1 MB, y las lecciones siguen sin red. |

Tiempos medidos en Railway el 29 de diciembre de 2026. Las decisiones sobre cada motor, con sus medidas, están en [`docs/adr`](docs/adr).

## Usarlo en tu equipo

Necesitas Node 26.

```bash
git clone https://github.com/mauriciomartinez0/learn-micro.git
cd learn-micro
npm install
npm run dev
```

Con eso funcionan las 25 lecciones. Para **cambiar** el código de Arduino o ESP32 también hace falta Docker y su compilador; la Pico no lo necesita.

```bash
npm run compiler            # Arduino Uno
npm run compiler -- esp32   # ESP32: la primera vez descarga unos 2 GB
```

Las **clases** y el panel del profesor (en construcción) se prueban con datos inventados:

```bash
npm run clases
```

### Carpetas

```
apps/web               La página: React, TypeScript, Vite, three.js y CodeMirror
apps/compiler          El servicio que compila: Node y arduino-cli en Docker
apps/classroom         El servicio de clases y cuentas: Node y SQLite (en construcción)
packages/core-circuit  Conexiones, reglas eléctricas y pista del carro
packages/sim           Las tres placas y las piezas simuladas
packages/lessons       Lecciones, componentes y sus programas
tests/e2e              Recorridos completos en Chrome
docs                   Plan, decisiones y estado del proyecto
```

### Pruebas

[![Pruebas](https://github.com/mauriciomartinez0/learn-micro/actions/workflows/pruebas.yml/badge.svg?branch=fase-2)](https://github.com/mauriciomartinez0/learn-micro/actions/workflows/pruebas.yml)

Corren todas en GitHub con cada cambio, y la página solo se publica si pasan.

```bash
npm test           # 181 pruebas de reglas, placas, lecciones, componentes y cuentas
npm run test:e2e   # 119 recorridos en Chrome y 15 pruebas de los compiladores
```

En tu equipo, la segunda necesita Google Chrome y los dos compiladores encendidos. Las lecciones se arman y se ejecutan como lo haría un estudiante, también con los errores más comunes: cables cruzados, piezas al revés o una tierra que falta.

### Agregar una lección

Una lección es una carpeta con sus datos y su programa, sin tocar el simulador:

1. Crea `packages/lessons/src/uno-09/` con `lesson.ts` (pasos, circuito correcto, ayudas y teoría) y el programa `.ino`.
2. Compílalo con `tools/compile-sketches.sh /uno-09/`. En la Pico este paso no existe.
3. Expórtala en `packages/lessons/src/index.ts`, súmala a su ruta en `routes.ts` y regístrala en `apps/web/src/lib/lessons.ts`.
4. Agrégala a la lista `LESSONS` de la prueba de su placa (`uno.test.ts`) y corre `npm test`: arma la solución paso a paso y revisa el circuito.

## Límites

- Cambiar el código de Arduino o ESP32 necesita internet. Las lecciones, sus programas y la Pico funcionan sin conexión.
- El ESP32 todavía no se puede usar con WiFi ni Bluetooth.
- El progreso vive en un solo navegador. Para llevarlo a otro equipo se exporta un archivo.
- No reemplaza al montaje real: ayuda a llegar mejor preparado.

## Lo que sigue

- [x] 25 lecciones en cuatro rutas, en 2D y 3D
- [x] Editor de código con compiladores publicados
- [x] Uso sin internet
- [ ] Prueba con un grupo de estudiantes
- [ ] Cuentas y panel para docentes: programado, falta publicarlo

El detalle está en el [plan técnico](docs/PLAN.md) y en el [estado del proyecto](docs/ESTADO.md). Para revisar el simulador con piezas de verdad está la guía [Comparar con placas reales](docs/COMPARAR-CON-PLACAS.md). Para probarlo con un grupo hay una [guía para quien dirige](docs/piloto/guia.pdf) y una [hoja para estudiantes](docs/piloto/estudiantes.pdf), listas para imprimir.

## In English

Learn Micro is a browser-based electronics simulator for Spanish-speaking high school students. They wire components on a virtual breadboard, write Arduino C++ or MicroPython, and the browser runs the real program on an emulated Arduino Uno, ESP32 or Raspberry Pi Pico, in 2D or 3D. Before anything runs, it checks the wiring and explains unsafe circuits, such as an LED without a resistor. It offers 25 lessons, works offline after the first visit and needs no account.

Built with TypeScript, React, three.js, WebAssembly, Web Workers, Docker and Caddy.

## Créditos

Hecho por [Mauricio Martínez](https://github.com/mauriciomartinez0), con diseño en Penpot. Las placas funcionan gracias a [avr8js](https://github.com/wokwi/avr8js), [rp2040js](https://github.com/wokwi/rp2040js), esp32sim, [MicroPython](https://micropython.org) y [Arduino CLI](https://github.com/arduino/arduino-cli). Sus licencias y las de las demás librerías están en [`licencias.txt`](apps/web/public/licencias.txt).
