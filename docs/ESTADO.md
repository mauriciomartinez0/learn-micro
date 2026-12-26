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
- `npm test`: reglas eléctricas, motor y lección. `npm run test:e2e`: 16 recorridos en Chrome y 6 pruebas del compilador (antes, `npm run compiler`).
- `tools/compile-sketches.sh` recompila los `.ino` (necesita la imagen `lm-s1-compiler`).
- Se usan workspaces de npm, no pnpm: pnpm no está instalado.
- Falta la prueba de aceptación de la fase 1: que un estudiante la termine sin ayuda.

**Mover y doblar (2026-12-25):** las piezas se arrastran o van con Mayús+flechas; la resistencia gira por sus patas; los cables se doblan arrastrándolos (hasta 12 dobleces) y sus extremos se reconectan.

**Fase 2 (2026-12-25), en local:**
- `apps/compiler`: servicio con arduino-cli. `npm run compiler` lo arranca en Docker en 127.0.0.1:8787; Vite le pasa `/api`. Compila en 1 a 2 s y guarda en memoria lo ya compilado.
- Aislamiento: sin privilegios, disco de solo lectura con `/tmp` temporal, límites de CPU, memoria, procesos y tiempo, solo Servo y librerías básicas, 120 peticiones por minuto e IP.
- Editor con CodeMirror: errores en español con su línea, Restaurar, y el código cambiado se guarda. Sin servidor, el programa original de la lección sigue funcionando.
- Exportar e importar progreso en Ajustes. Un archivo se acepta entero o se rechaza; importar nunca ejecuta el código.

**Vista 3D (2026-12-25):** interruptor 2D/3D sobre el tapete; se recuerda la elección. `apps/web/src/space`, con three.js (se descarga solo al pasar a 3D, unos 160 kB).
- Referencia del usuario: learn-esp32.vercel.app. Modelos y textos propios, hechos con código y a escala.
- Al pasar el cursor (o tocar, o con el teclado) se explica cada pin, agujero, componente y cable. En el protoboard se iluminan los cinco agujeros unidos.
- Se arma igual que en 2D: `bench/useBench.ts` tiene la lógica común; `Flat.tsx` y `Space.tsx` solo dibujan. Arrastrar el fondo gira, botón derecho o Mayús desplaza, rueda o dos dedos acercan, Q y E giran.
- El botón RESET de la placa reinicia el programa en marcha.
- Solo está el Arduino Uno: el ESP32 en 3D llega con su lección.
- Falta medirlo en un equipo modesto con gráfica integrada.

**Falta antes de desplegar el compilador:** el contenedor conserva acceso a la red (el plan pide «sin red»); detrás de un proxy, el límite por IP vería solo la del proxy; falta DHT.

**Limitaciones a propósito:** Botón, Potenciómetro, HC-SR04 y Servo salen apagados en el cajón; no hay inicio ni lección 03, y por eso no está la flecha de volver.

**Sin hacer todavía:** S2 (Pico), S3 (ESP32). Repositorio: github.com/mauriciomartinez0/learn-micro (rama main). **GitHub lo muestra como público** (visto el 2026-12-25), aunque aquí constaba como privado: el usuario debe decidir. Nada desplegado.

## Próximos pasos
1. **Cerrar la fase 2:** quitar la red al compilador y decidir dónde desplegarlo.
2. **S2, Pico** y **S3, ESP32:** pruebas de motor, con ADR 0002 y 0003. Si el ESP32 falla, v1.1.
3. Seguir con las fases 3 a 5 de `PLAN.md`.

No hacer público el repositorio sin que el usuario lo pida.

## Pendientes
**Diseño, v1:** botón de cerrar en Ajustes móvil; confirmación de "Borrar progreso"; modo oscuro de las pantallas nuevas; aviso "va más lenta que la realidad"; calendario y menús desplegados (panel v2).
**Diseño, v2:** código temporal y espera creciente del PIN (Penpot aún muestra el flujo anterior); apodo ocupado; datos de ejemplo contradictorios entre P4 y P7a.
**Riesgos:** nombre "Learn Micro" sin comprobar dominio ni marca; SG90, DHT11 y ESP32 DevKit V1 sin fuente oficial cotejada; privacidad de menores por revisar antes de la v2.
**Usuario:** ajustar lecciones y tiempos (8/6/6/5 son propuesta).
