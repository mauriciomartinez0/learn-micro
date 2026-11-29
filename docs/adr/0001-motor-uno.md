# ADR 0001: motor del Arduino Uno (spike S1)

Fecha: 2026-11-29. Estado: **propuesto**. La medición en un portátil del colegio se omite por ahora (decisión del usuario, sin acceso a los equipos); queda como riesgo abierto.

## Qué funciona (5 pruebas en Node, pasan)
Sketches compilados con arduino-cli 1.6.0 (AVR 1.8.8, Servo 1.3.0), en contenedor sin red: GPIO, Serial (transmisión),
PWM en D9, ADC en A0, Servo en D6, HC-SR04 con y sin eco, rechazo de HEX dañado.

## Rendimiento: i5-9300H, Chrome 158 headless, motor en Web Worker
"Máx." es la velocidad máxima frente al tiempo real. Una corrida por caso.

| Condición | parpadeo | barrera | pwm_adc |
|---|---|---|---|
| Normal, máx. | 2,56x | 1,90x | 2,46x |
| Normal, simulado/real | 0,999 | 0,999 | 0,999 |
| Un hilo con 1 proceso compitiendo, simulado/real | 0,986 | **0,793** | 0,974 |
| Un hilo con 2 procesos compitiendo, simulado/real | **0,707** | **0,539** | **0,717** |

La animación se mantuvo a 60 fps de media. Worker: 43,7 kB (11,7 kB gzip).
Las filas x2/x4 de `measure.mjs` NO sirven: el freno de Chrome no se aplica al Worker.
Competir por un hilo aproxima una CPU lenta, pero no la reproduce. La página de prueba es mínima: sin el lienzo SVG ni CodeMirror.

## Decisión propuesta
Seguir con avr8js. Cuando no alcance, la simulación se retrasa sin congelar la interfaz, y la interfaz debe avisar
("va más lenta que la realidad"). Si el equipo real no llega a ~1x en `barrera`: optimizar el bucle (p. ej. saltar esperas de delay/pulseIn).

## Falta
Medir en el portátil real; recepción por Serial; interrupciones externas; comparación con un Uno físico.
