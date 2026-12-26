# ADR 0003: motor del ESP32 (spike S3)

Fecha: 2026-12-26. Estado: **aceptado**; ya está en la app (`packages/sim/src/esp32.ts`). Código de la prueba: `spikes/s3-esp32`.

## Resultado
**El ESP32 puede entrar en la v1.** Programas de Arduino sin modificar, compilados con el núcleo oficial de Espressif (4.0.0),
arrancan desde la ROM del chip dentro del navegador, sobre esp32sim v0.5.0 (MIT, commit `df873fe5`).

Pasan 7 pruebas, las mismas con la CPU normal y con la CPU a 1/12: parpadeo en GPIO23 (periodo de 1000 ± 1 ms) con Serial,
botón con pull-up interno, analógico, `analogWrite`, HC-SR04 con `pulseIn`, Serial de entrada, y una de interrupción, pull-down,
servo por LEDC y `delayMicroseconds`.

## Lo que añadimos al motor
Va en `tools/esp32-engine/add/`; la construcción falla si deja de encajar.
- `learn.patch` (21 líneas): engancha la placa `learn` y corrige los pull internos de los pines RTC (0, 2, 4, 12 a 15, 25 a 27, 32 y 33),
  que esp32sim no modela. Sin eso, un botón suelto en GPIO4 leía 0, como si estuviera pulsado. Se puede proponer al proyecto original.
- `learn_board.rs`: HC-SR04 con tiempos exactos.
- `learn_api.rs`: fijar y soltar entradas, lectura analógica, y consultar pines y PWM desde JavaScript.

## Medido en Chrome, dentro de un Worker (i5-9300H, una corrida, sin nada compitiendo)
| Descarga | Sin comprimir | gzip | brotli |
|---|---|---|---|
| Motor | 5,7 MB | 1,65 MB | 1,15 MB |
| ROM del chip | 858 kB | 448 kB | 385 kB |
| Cada programa | 320 kB | 190 kB | 170 kB |

| Programa | CPU | Simulado/real | Worker ocupado | Máximo estimado |
|---|---|---|---|---|
| Parpadeo con `delay` | 1/12 | 1,000 | 45 % | 4,3x |
| Botón, analógico y HC-SR04 | 1/12 | 0,999 | 45 % | 3,2x |
| Bucle sin pausas | normal | **0,137** | 99 % | |
| Bucle sin pausas | 1/8 | 0,910 | 94 % | |
| Bucle sin pausas | 1/12 | 1,000 | 69 % | 1,5x |

El máximo se estima dividiendo la velocidad a fondo por la ocupación. Del arranque al primer texto del programa: 0,7 a 1,1 s.

## Decisión
1. **esp32sim con la CPU a 1/12 y el reloj en hora**, el mismo arreglo que en la Pico (ADR 0002). Aquí es una opción del propio motor
   (`set_approximate_jit_timing`). Un programa que cuente las vueltas de un bucle verá un ESP32 más lento que el real.
2. Descargar el motor solo al abrir una lección de ESP32: con la ROM son 2,1 MB en gzip, unas siete veces la Pico.
3. Compilar en el servicio que ya existe, con otra imagen.

## En la app (2026-12-26)
- El reloj de la página empieza con el programa: el arranque del chip (0,6 s) corre lo más rápido posible y su texto no se muestra.
- **Imagen del compilador recortada de 7,2 a 1,5 GB** (`apps/compiler/esp32/trim.sh`). Construirla descarga unos 2 GB.
- **Compilar tarda unos 5 s**; el núcleo ya compilado se reutiliza porque cada puesto de trabajo usa siempre la misma carpeta. Arrancar el servicio tarda unos 25 s.
- El programa de cada lección va ya compilado: funciona sin servidor.
- División entre cero, memoria ajena y reinicios se explican en español en el monitor serial, y la placa vuelve a empezar, como la real.

## Costes
- **Compilar tarda más:** unos 5 s con 3 procesadores, frente a 1 o 2 s del Uno.
- **Una recursión sin fin no avisa.** En la placa salta una protección de memoria que el motor no modela: aquí el programa se queda quieto. La página sigue bien.
- El proyecto declara el ESP32 clásico como «early», y su documentación no siempre coincide con el código. Se queda fijado por commit.

## Falta
- La curva alta del analógico (de 2,5 a 3,3 V) es aproximada: compararla con una placa.
- DHT11, la librería ESP32Servo, WiFi y otros navegadores: sin probar.
- Medir en un equipo modesto: el bucle sin pausas tiene poco margen.
