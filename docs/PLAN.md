# Learn Micro: plan técnico de la v1

Estado: **aprobado** (propuesto el 2026-11-29). Diseño: archivo de Penpot `idea1`.

## 1. Alcance

| | v1 | v2 |
|---|---|---|
| Lecciones abiertas, sin candados | Sí | Sí |
| Simulador Uno y Pico | Sí | Sí |
| Simulador ESP32 | Solo si pasa el spike S3 | Sí |
| Robótica (sobre Uno) | Sí | Sí |
| Cuentas | No: progreso en el navegador, exportar e importar | Código de clase + apodo + PIN |
| Panel del profesor | No | Sí |

Fuera de la v1: edición libre con cualquier librería de Arduino, Wi-Fi y Bluetooth simulados, 3D.
Las cantidades de lecciones del diseño (8/6/6/5) son propuesta; se ajustan al plan de clase.

## 2. Qué se comprobó (2026-11-29)

| Opción | Hallazgo | Uso |
|---|---|---|
| `wokwi/avr8js` | MIT, activo. Ejecuta código máquina AVR ya compilado; no compila | Motor del Uno |
| `wokwi/rp2040js` | MIT, activo. Corre MicroPython (documentado en Node). Sistema de archivos de solo lectura | Motor de la Pico, sujeto a S2 |
| `mikroverk/esp32sim` | MIT, Rust → WASM. ESP32 clásico "early" según un artículo de terceros; no leímos su documentación | Candidato ESP32, sujeto a S3 |
| `davidmonterocrespo24/velxio` | AGPLv3 según su artículo. ESP32 corre en el servidor con QEMU | No usar su código |
| `sfranzyshen/ASTI` | Licencia de código disponible o AGPLv3 | No usar |
| `vittascience/local-arduino-compilator` | avr-gcc en v86; sin licencia visible, inmaduro | No usar |
| `wokwi/wokwi-elements` | MIT | Referencia; las ilustraciones son propias |

No comprobado: rendimiento en portátiles del colegio, tamaño de descarga, MicroPython con rp2040js dentro del navegador.

## 3. Arquitectura

```
Navegador (PWA estática)
  UI React ── estado ── IndexedDB (progreso, circuitos, código)
     │
     ├─ core-circuit   netlist, reglas eléctricas, pistas    (TS puro, probado en Node)
     └─ Web Worker     avr8js | rp2040js | (esp32)  <─ eventos de pines ─>  core-parts
                              ▲ hex
Servicio de compilación (contenedor aparte): arduino-cli → hex, con caché por hash
```

- **Repo:** monorepo pnpm: `apps/web`, `apps/compiler`, `packages/{core-circuit,core-parts,sim,lessons}`.
- **Web:** React, TypeScript, Vite, CodeMirror 6, SVG para el lienzo. Tokens CSS exportados desde Penpot.
- **Contrato de motor:** `load(program)`, `start`, `stop`, `reset`, `setInput(pin, valor)`, `onPin`, `onSerial`. Cada placa es un adaptador.
- **Lecciones como datos:** pasos, circuito esperado, código inicial, validaciones y textos ES (clave preparada para EN), con esquema validado en CI.

### Decisiones
1. **Compilación del Uno en servidor propio.** No hallamos un compilador en el navegador maduro y con licencia clara. El código inicial de cada lección se **precompila** y viaja con la app, así que la lección abre sin servidor; solo editar código lo necesita.
2. **La Pico no compila:** se envía el script de MicroPython por el REPL, porque el sistema de archivos es de solo lectura.
3. **Electricidad por reglas, no SPICE.** Netlist con union-find y trazado de caminos: LED sin resistencia, LED al revés, GND ausente, corto VCC-GND, pin distinto al del código, 5 V en pin de 3,3 V. La corriente se calcula solo en ramas simples; en lo demás no se muestra un número.
4. **Progreso:** archivo JSON versionado. Importar **reemplaza** tras confirmar, valida esquema y tamaño y nunca ejecuta el código importado por sí solo.

### Seguridad del compilador
Recibe código no confiable: contenedor sin red, usuario sin privilegios, disco de solo lectura salvo un temporal por petición, límites de CPU, memoria, tiempo y tamaño, librerías en lista blanca (Servo, DHT), límite por IP (ojo: un colegio sale por una sola IP) y prueba de que `#include` no lee archivos del sistema.

## 4. Spikes primero

| # | Pregunta | Se acepta si |
|---|---|---|
| S1 | ¿Uno con avr8js en un Worker, con Serial, PWM, ADC, Servo y HC-SR04? | 1 s simulado ≈ 1 s real en un portátil del colegio, con la UI fluida |
| S2 | ¿MicroPython en rp2040js dentro del navegador? | Parpadeo en GP15; arranque y descarga medidos y tolerables |
| S3 | ¿ESP32 clásico con esp32sim y firmware de Arduino? | GPIO23 parpadea y Serial funciona sin parches propios grandes |

Equipo objetivo: portátil con 8 GB de RAM y, sin confirmar, Intel i5 (generación desconocida).

Si S3 falla, la ruta ESP32 sale en la v1.1 y en la v1 se anuncia como "próximamente"; no se finge con otro motor.

## 5. Fases

| Fase | Entregable | Se acepta si |
|---|---|---|
| 0 | Spikes S1-S3 | Decisión escrita por placa (ADR) |
| 1 | Lección 02 de Uno de punta a punta: cablear, ejecutar, serial, error sin resistencia | Un estudiante la termina sin ayuda |
| 2 | Compilador, editor, progreso, exportar e importar | Editar código y recuperar el progreso en otro equipo |
| 3 | Rutas, biblioteca, inicio, móvil, tema oscuro | Coincide con Penpot; AA; usable a 1366x640 y 390x844 |
| 4 | Contenido Arduino y Robótica; luego Pico y, si procede, ESP32 | Cada lección compila y su solución pasa en CI |
| 5 | PWA sin conexión, piloto con un grupo, demo y README | Funciona en la sala del colegio |

**Pruebas:** unidad en `core-circuit`; cada lección se compila y ejecuta en CI; e2e con Playwright de la lección 02. Al menos una lección por placa se contrasta con **hardware real**.

## 6. Riesgos

- **Portátiles débiles:** medir en S1 con un equipo real, no con el de desarrollo.
- **Internet del colegio:** código precompilado y PWA; si falla el compilador se dice y se conserva el código.
- **Placa sin verificar:** SG90, DHT11 y ESP32 DevKit V1 no tienen fuente oficial cotejada; comprobar con piezas físicas.
- **Nombre:** dominio y marca de "Learn Micro" sin verificar.

## 7. Notas para la v2
PIN de 4 dígitos con hash lento y espera creciente tras fallos (sin bloqueo permanente). El profesor lo restablece con un código temporal de un solo uso y nunca ve el PIN. Sin borrado automático: los datos quedan hasta que el profesor los borre. Privacidad de menores por revisar con el colegio antes de lanzar.
