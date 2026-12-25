# Learn Micro: estado y próximos pasos

Actualizado: 2026-12-25. Leer primero este archivo; luego `docs/PLAN.md` y `docs/adr/0001-motor-uno.md`.

## Qué es
Simulador web de circuitos y lecciones (Arduino, ESP32, Pico, Robótica) para estudiantes de 10 y 11, y pieza de portafolio.
Diseño en Penpot, archivo `Learn Micro` (antes `idea1`).

## Decisiones del usuario
- Estilo "El banco de trabajo" y titular "Arma circuitos sin quemar nada": aprobados.
- Lecciones abiertas, sin candados. v1 sin cuentas: progreso en el navegador, con exportar e importar archivo.
- Panel del profesor: diseñado, se programa en la v2. Sin borrado automático a los 90 días.
- v2: código + apodo + PIN; el profesor lo restablece con código temporal de un solo uso; espera creciente en vez de bloqueo.
- Plan técnico aprobado. Si el ESP32 no funciona bien, pasa a la v1.1.
- Medir en portátiles del colegio: **descartado** por el usuario (2026-12-25). No volver a proponerlo.
- Orden: primero la lección 02 del Uno; Pico y ESP32 después (2026-12-25).
- Logo nuevo (2026-12-25): la µ es a la vez una señal digital, de bajo a alto. Fuente: `apps/web/public/logo.svg`.

## Hecho
**Diseño (Penpot, 5 páginas):** fundamentos, componentes, escritorio, móvil y panel v2. Tema Claro activo.
Revisado en claro por Claude solo en parte; el resto lo reportaron los agentes.

**Prueba S1, Arduino Uno:** `spikes/s1-uno` (instrucciones en su README).
- Compila 3 sketches con arduino-cli en Docker sin red (imagen local `lm-s1-compiler`).
- 5 pruebas en Node pasan: LED y serial, HC-SR04 con y sin eco, servo, PWM/ADC, HEX dañado.
- En Chrome (i5-9300H): tiempo real; máximo 2,6x en parpadeo y 1,9x en barrera. Con un hilo y 1 proceso compitiendo, barrera baja al 79 %; con 2, al 54 %.
- Es código de prueba, no la app. Las filas x2/x4 de `measure.mjs` no miden el motor.

**Lección 02 del Uno (fase 1):** `apps/web`, con `packages/{core-circuit,sim,lessons}`. `npm install`, `npm run dev`.
- Cablear con ratón, dedo o teclado; ejecutar; monitor serial en los dos sentidos; error sin resistencia y otros ocho.
- Escritorio, 1366x640, móvil y tema oscuro. El circuito y el avance se guardan en `localStorage`.
- `npm test`: reglas eléctricas, motor y lección. `npm run test:e2e`: 6 recorridos en Chrome.
- `tools/compile-sketches.sh` recompila los `.ino` (necesita la imagen `lm-s1-compiler`).
- Se usan workspaces de npm, no pnpm: pnpm no está instalado.
- Falta la prueba de aceptación de la fase 1: que un estudiante la termine sin ayuda.

**Limitaciones a propósito:** el código es de solo lectura (editar necesita el compilador, fase 2); Botón, Potenciómetro, HC-SR04 y Servo salen apagados en el cajón; no hay inicio ni lección 03, y por eso no está la flecha de volver.

**Sin hacer todavía:** S2 (Pico), S3 (ESP32). Repositorio privado: github.com/mauriciomartinez0/learn-micro (rama main). Nada desplegado.

## Próximos pasos
1. **Fase 2:** servicio de compilación, editor con CodeMirror, exportar e importar progreso.
2. **S2, Pico** y **S3, ESP32:** pruebas de motor, con ADR 0002 y 0003. Si el ESP32 falla, v1.1.
3. Seguir con las fases 3 a 5 de `PLAN.md`.

No hacer público el repositorio sin que el usuario lo pida.

## Pendientes
**Diseño, v1:** botón de cerrar en Ajustes móvil; confirmación de "Borrar progreso"; modo oscuro de las pantallas nuevas; aviso "va más lenta que la realidad"; calendario y menús desplegados (panel v2).
**Diseño, v2:** código temporal y espera creciente del PIN (Penpot aún muestra el flujo anterior); apodo ocupado; datos de ejemplo contradictorios entre P4 y P7a.
**Riesgos:** nombre "Learn Micro" sin comprobar dominio ni marca; SG90, DHT11 y ESP32 DevKit V1 sin fuente oficial cotejada; privacidad de menores por revisar antes de la v2.
**Usuario:** ajustar lecciones y tiempos (8/6/6/5 son propuesta).
