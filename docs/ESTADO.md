# Learn Micro: estado y próximos pasos

Actualizado: 2026-11-29. Leer primero este archivo; luego `docs/PLAN.md` y `docs/adr/0001-motor-uno.md`.

## Qué es
Simulador web de circuitos y lecciones (Arduino, ESP32, Pico, Robótica) para estudiantes de 10 y 11, y pieza de portafolio.
Diseño en Penpot, archivo `idea1` (el nombre solo puede cambiarlo el usuario a mano).

## Decisiones del usuario
- Estilo "El banco de trabajo" y titular "Arma circuitos sin quemar nada": aprobados.
- Lecciones abiertas, sin candados. v1 sin cuentas: progreso en el navegador, con exportar e importar archivo.
- Panel del profesor: diseñado, se programa en la v2. Sin borrado automático a los 90 días.
- v2: código + apodo + PIN; el profesor lo restablece con código temporal de un solo uso; espera creciente en vez de bloqueo.
- Plan técnico aprobado. Si el ESP32 no funciona bien, pasa a la v1.1.
- Medir en portátiles del colegio: **omitido por ahora** (sin acceso). Equipos: 8 GB de RAM, i5 sin confirmar.

## Hecho
**Diseño (Penpot, 5 páginas):** fundamentos, componentes, escritorio, móvil y panel v2. Tema Claro activo.
Revisado en claro por Claude solo en parte; el resto lo reportaron los agentes.

**Prueba S1, Arduino Uno:** `spikes/s1-uno` (instrucciones en su README).
- Compila 3 sketches con arduino-cli en Docker sin red (imagen local `lm-s1-compiler`).
- 5 pruebas en Node pasan: LED y serial, HC-SR04 con y sin eco, servo, PWM/ADC, HEX dañado.
- En Chrome (i5-9300H): tiempo real; máximo 2,6x en parpadeo y 1,9x en barrera. Con un hilo y 1 proceso compitiendo, barrera baja al 79 %; con 2, al 54 %.
- Es código de prueba, no la app. Las filas x2/x4 de `measure.mjs` no miden el motor.

**Sin hacer todavía:** la app con el diseño, S2 (Pico), S3 (ESP32). Repositorio privado: github.com/mauriciomartinez0/learn-micro (rama main). Nada desplegado.

## Próximos pasos
1. **S2, Pico:** rp2040js + MicroPython en un Worker; LED en GP15 y serial; medir arranque, descarga y velocidad. ADR 0002. (Pendiente de que el usuario lo confirme.)
2. **S3, ESP32:** esp32sim (MIT, "early" según un tercero): GPIO23 y Serial. ADR 0003. Si falla, v1.1.
3. **Fase 1:** monorepo `apps/web` y lección 02 de Uno de punta a punta con el diseño (cablear, ejecutar, serial, error sin resistencia).
4. Seguir con las fases 2 a 5 de `PLAN.md`.

No hacer público el repositorio sin que el usuario lo pida.

## Pendientes
**Diseño, v1:** botón de cerrar en Ajustes móvil; confirmación de "Borrar progreso"; modo oscuro de las pantallas nuevas; aviso "va más lenta que la realidad"; calendario y menús desplegados (panel v2).
**Diseño, v2:** código temporal y espera creciente del PIN (Penpot aún muestra el flujo anterior); apodo ocupado; datos de ejemplo contradictorios entre P4 y P7a.
**Riesgos:** rendimiento en portátiles del colegio sin medir; nombre "Learn Micro" sin comprobar dominio ni marca; SG90, DHT11 y ESP32 DevKit V1 sin fuente oficial cotejada; privacidad de menores por revisar antes de la v2.
**Usuario:** renombrar el archivo `idea1` en Penpot; ajustar lecciones y tiempos (8/6/6/5 son propuesta).
