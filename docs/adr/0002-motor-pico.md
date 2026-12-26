# ADR 0002: motor de la Raspberry Pi Pico (spike S2)

Fecha: 2026-12-26. Estado: **aceptado** y en la app (`packages/sim/src/pico.ts`). Prueba original: `spikes/s2-pico`.

## Qué funciona
MicroPython oficial v1.29.0 sin modificar, sobre rp2040js 1.4.4 (MIT). Pasan 7 pruebas en Node:
parpadeo en GP15 a su hora, botón con resistencia interna, analógico, PWM y servo (pulso de 1,5 ms), HC-SR04 con `time_pulse_us`,
errores con su línea, detener un `while True: pass`, programas de 400 líneas y leer lo que escribe el estudiante.

El programa entra por el REPL en modo «raw», como hace Thonny. No hace falta servidor ni compilar.

## Medido en Chrome, dentro de un Worker (i5-9300H, una corrida)
| | |
|---|---|
| Descarga (gzip) | 301 kB: MicroPython 252, motor 35, arranque 14 |
| Arranque hasta el REPL | 90 ms |
| Ejecutar un programa corto | 10 a 26 ms |

| Programa (4 s) | CPU | Simulado/real | Worker ocupado |
|---|---|---|---|
| Parpadeo con `sleep(1)` | 1/8 | 1,000 | 1 % |
| Servo con `sleep_ms(10)` | 1/8 | 1,000 | 4 % |
| Bucle sin pausas | normal | **0,208** | 98 % |
| Bucle sin pausas | 1/8 | 0,890 | 91 % |
| Bucle sin pausas | 1/12 | 0,998 | 53 % |

## Decisión
Usar rp2040js con MicroPython, y dos ajustes propios:
1. **CPU más lenta, reloj en hora.** Un intérprete en JavaScript no alcanza los 125 MHz. Cada instrucción cuenta como unas 8 a 12,
   así `sleep`, `ticks_ms`, PWM y los pulsos siguen siendo correctos aunque el programa no tenga pausas.
   Con 1/8 pasan las mismas 7 pruebas. Conviene ajustarlo solo, según lo que dé el equipo.
   Consecuencia: un programa que mida cuántas vueltas da un bucle verá una Pico más lenta que la real.
2. **Atajos de memoria**, en una subclase, sin tocar la librería: de 0,18x a 0,29x en Node.

## Falta
- Guardar archivos desde el programa: la documentación de rp2040js dice que la memoria flash es de solo lectura. No se probó.
- DHT11, segundo núcleo y `machine.Timer`: sin probar.
- Comparar con una Pico física.
