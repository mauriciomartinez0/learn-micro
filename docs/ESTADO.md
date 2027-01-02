# Learn Micro: estado y próximos pasos

Actualizado: 2027-01-02. Leer primero este archivo; luego `docs/PLAN.md` y `docs/adr/`.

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

**Publicado (2026-12-26): https://learn-micro.up.railway.app**, en Railway, proyecto `learn-micro` (a petición del usuario).
- La página: `apps/web/Dockerfile` la compila y Caddy la sirve (`apps/web/Caddyfile`: cabeceras de seguridad, caché y paso a los compiladores). Uso de memoria en reposo: 12 MB; límites de 0,5 GB y 1 procesador.
- **Los dos compiladores están publicados desde el 2026-12-28** (a petición del usuario). Ver «Compiladores en Railway», más abajo.
- **Subir a la rama `fase-2` de GitHub publica sola** (desde 2026-12-26, a petición del usuario): Railway construye cada commit y cambia la página cuando la versión nueva responde; si falla, sigue la anterior. Desde el 2027-01-01 espera a las pruebas de GitHub (ver «Pruebas automáticas»). Si se pasa a `main`, hay que cambiar la rama en el servicio. El Dockerfile y la comprobación de salud están puestos en el servicio; `railway.json` está en desuso y no se usa.
- Base de datos (cuentas, seguimiento de profesores): el usuario la deja para más adelante. Hoy el avance vive en el navegador.
- Para probar la página publicada: `SITE=https://learn-micro.up.railway.app node --test tests/e2e/uno-lecciones.test.mjs`. Fallan solo las que necesitan cortar el servidor.
- `node tools/licencias.mjs` junta las licencias en `apps/web/public/licencias.txt` (enlace en Ajustes). Repetirlo al cambiar dependencias.

**Sin internet e instalable (2026-12-28), en `fase-2`:** después de la primera visita, la página abre y simula sin red. En Ajustes dice «Sin internet: Lista para usar».
- Al compilar, `apps/web/offline.ts` escribe `dist/sw.js` a partir de `apps/web/sw.js`, con la lista de archivos y una versión que sale de su contenido. En `npm run dev` no se activa.
- Primera visita: guarda todo menos el ESP32 (cerca de 1 MB por la red). El ESP32 (unos 3 MB) se guarda al abrir una de sus lecciones, salvo que el navegador pida ahorrar datos.
- Con red, la página se pide siempre al servidor: una versión nueva se ve al recargar. Si la red tarda más de 4 s, abre lo guardado. Lo que no cambió no se vuelve a descargar.
- Sin red no se puede compilar código cambiado de Arduino ni ESP32: se avisa y el código queda guardado.
- Iconos e instalación: `manifest.webmanifest` e `icono-*.png`, hechos desde `logo.svg`. Comprobado también con Caddy, con sus cabeceras de seguridad y el servidor apagado.
- En las pruebas de navegador va apagado (`open(..., offline)` en `helpers.mjs`), porque taparía los fallos del servidor. Se prueba en `sin-internet.test.mjs`.
- `README.md` rehecho el 2027-01-01, con una demostración animada y capturas de la app en `docs/img`. Si cambia la pantalla de la lección, hay que repetirlas.

**Inicio y biblioteca de componentes (2026-12-28), en `fase-2`:** salen de las imágenes de Penpot exportadas antes (Penpot no estaba conectado). Con ellas, la fase 3 de `PLAN.md` está completa.
- Direcciones: `#/` es el inicio, `#/rutas/<ruta>` las lecciones y `#/componentes/<pieza>` una ficha. Las tres comparten cabecera (`Site.tsx`); en el celular los enlaces van abajo.
- Inicio (`HomeView.tsx`): portada con las cuatro placas y sus cables, y «Sigue donde quedaste» con el paso que falta y tres lecciones más. El orden lo da `upNext` (`lessons/src/resume.ts`): lo que queda de la ruta y luego las demás. El progreso guarda ahora la última lección abierta (`last`, opcional: los archivos de antes siguen valiendo).
- Componentes (`LibraryView.tsx`): diez piezas, con buscador sin tildes, dibujo con el nombre de cada pata, tabla de pines, datos, programa de ejemplo que se copia y lecciones donde se usa. Los datos están en `lessons/src/parts.ts`; cinco programas propios, en `lessons/src/partes`. Una prueba arma cada tabla tal cual y corre su programa.
- Distinto de Penpot: los pines son los de las lecciones (no los de ejemplo), hay diez piezas en vez de ocho, y se añadió «Practica en una lección». El celular de Componentes lo propuso Claude: en Penpot no está. La portada del celular se dedujo de una imagen medio tapada por un aviso.
- Datos de las piezas cotejados en la web (HC-SR04, SG90, DHT11, TCRT5000, L298N y zumbador). Donde las fuentes no coinciden se usó lo más prudente: DHT11 cada 2 s y L298N de 5 a 35 V.

**Robótica, lección 05 (2026-12-27), en `fase-2`:** «Sigue la línea», en 2D y 3D. Con ella está la ruta completa de Robótica.
- Pieza nueva: sensor de línea TCRT5000 (VCC, GND, DO y AO, que no se usa), en 2D y 3D y en el cajón de todas las placas. DO da alto sobre negro y bajo sobre blanco, y responde con el voltaje que recibe: a 5 V, en el ESP32 y la Pico se avisa. Caben dos. Fuera de la pista, un botón cambia el piso de blanco a negro.
- El de la izquierda del protoboard va en el lado izquierdo del carro (`lineSensors` en `core-circuit`). DO al pin 12 (izquierdo) y al 11 (derecho). VCC y GND pasan de un sensor al otro con dos cables en el protoboard. Avisos: cruzados, en otro pin, al revés, sin corriente y sin señal.
- La línea mide 2 cm de ancho y los sensores van a 2 cm del centro, bajo la punta del carro (`LINE`, `bend` y `darkBelow` en `track.ts`). La pista muestra qué parte lleva y qué ve cada sensor.
- Se completa al recorrer la línea en orden y parar en la franja de la meta (objetivo `follow`): 14,6 s, sin separarse más de 1,1 cm. Si se aleja 8 cm, avisa que la perdió.
- Simplificaciones: el sensor ve blanco o negro justo en un punto y no hay que ajustar su tornillo.

**Robótica, lección 04 (2026-12-27), en `fase-2`:** «Robot que esquiva», en 2D y 3D: el carro de la 03 con el HC-SR04 delante. Si algo está a menos de 25 cm, para y gira 90° a la derecha.
- TRIG en el pin 12 y ECHO en el 11. La pista mide 160 × 120 cm y tiene tres cajas de 15 cm, que se arrastran con el ratón, el dedo o las flechas, también con el carro andando. «Reiniciar» las devuelve a su sitio.
- El sensor mide de verdad lo que tiene delante, hasta 15° a cada lado (`gapAhead` en `core-circuit/src/track.ts`); en la pista se ve como un abanico azul. Las cajas y las paredes detienen el carro (`settle`).
- Se completa al esquivar tres veces sin chocar (objetivo `avoid`). Un choque se explica y la cuenta vuelve a empezar: lo que roza por los lados no lo ve, como en uno real.
- Con cajas en sitios al azar, en unas tres de cada cuatro pistas no choca en 30 s; en su sitio inicial, no choca en un minuto.
- Simplificación: las paredes inclinadas respecto al sensor también devuelven el sonido. En la realidad, a veces no.
- Corregido de paso: el monitor serial dejaba de seguir la última línea cuando llegaban varias de golpe.

**Robótica, lección 03 (2026-12-27), en `fase-2`:** «Un carro que avanza y gira», en 2D y 3D. La pantalla de la pista la propuso Claude: en Penpot solo está el dibujo pequeño del carro.
- El controlador L298N viene puesto, con motores y batería conectados: no se mueve, ni se elige, ni se quita (`isGiven` en `core-circuit`; `withGiven` en `lessons` lo añade al abrir la lección). El estudiante une GND e IN1 a IN4 (pines 7, 6, 5 y 4). ENA y ENB llevan sus puentes puestos.
- Interruptor Circuito/Pista sobre el tapete, junto a 2D/3D. Al ejecutar con el circuito bien, pasa solo a la pista; con un error, se queda en el circuito. En el circuito, unas flechas muestran hacia dónde gira cada rueda.
- La pista (`apps/web/src/track`) mide 140 × 120 cm, en cuadros de 20 cm. A toda fuerza el carro recorre un cuadro por segundo y gira 90° en medio segundo. Se completa al pasar por 1 y por 2 y detenerse en la meta (objetivo `route`).
- El movimiento se calcula junto al motor de la placa (`packages/sim/src/rover.ts`), no en la pantalla: así las lecciones 04 y 05 pueden poner sensores en el carro.
- Simplificaciones: el carro frena casi en seco, no patina, sus dos motores son iguales y la batería no se gasta. Uno real se desvía un poco y hay que ajustar los tiempos.
- Avisos: GND sin unir, corriente en el GND del controlador, cable en otro pin y cables que faltan.

**Robótica, lecciones 01 y 02 (2026-12-27), en `fase-2`:** la ruta ya se abre. Usa el Arduino Uno. El usuario aprobó los cinco temas: 01 sensor de reversa, 02 barrera que se abre sola, 03 un carro que avanza y gira, 04 robot que esquiva y 05 sigue la línea.
- 01: HC-SR04 y zumbador; pita más rápido cuanto más cerca está el objeto. Se completa al oír dos ritmos a dos distancias (objetivo `rhythm`). 02: HC-SR04 y servo; se abre a menos de 20 cm y se cierra al alejar el objeto (objetivo `gate`). La 02 sale de Penpot; el montaje de las dos y la 01 los propuso Claude.
- Pieza nueva: zumbador activo de 5 V, en 2D y 3D, solo en el cajón del Uno. **Suena de verdad** (`apps/web/src/lib/sound.ts`), con un botón para silenciarlo que se recuerda. Mientras pita se ven ondas a su alrededor. Avisos: al revés, en otro pin, sin GND y a medio conectar.
- Simplificación: siempre suena con el mismo tono, también con `tone()`.
- Una lección puede decir con qué valor empieza una pieza (`first`): en estas dos, el objeto empieza a 60 cm.
- La placa de una lección la da su ruta, no el comienzo de su nombre (`progress.ts`).
- Para el carro (03 a 05) se usa el L298N. Si en el colegio usan otro controlador, el usuario avisará.

**Lecciones 01 y 03 a 06 del ESP32 (2026-12-27), en `fase-2`:** con la 02, están las seis del ESP32, en 2D y 3D. Los temas de la 03 a la 06 y sus montajes los propuso Claude.
- 01 «Conoce tu placa» (se explora), 03 un botón que recuerda (un toque enciende y otro apaga), 04 perilla y brillo (lecturas de 0 a 4095, `printf`), 05 distancia bajando los 5 V de ECHO a 3,3 V, 06 alarma de calor con el LED azul de la placa.
- Objetivos nuevos en `goal.ts`: `toggle` (el LED sigue encendido al soltar, y el segundo toque lo apaga) y `alarm` (la luz enciende con el calor y se apaga al bajar la temperatura).
- Resistencias de 1 kΩ y 2 kΩ en el cajón de las placas de 3,3 V, con sus franjas de colores verdaderas (`art/resistor.ts`). Aviso nuevo: «Al pin D18 le llega poco voltaje», si se ponen al revés.
- Corregido: en el ESP32, el pin de ECHO arrancaba leyéndose en alto y la primera medida del HC-SR04 salía 0.0 cm tras un segundo de espera.
- Corregido: en pantallas anchas, el menú de una pieza podía quedar debajo de los botones de zoom.
- `esp32.test.ts` corre cada programa ya compilado con su circuito.

**Lecciones 01 y 03 a 06 de la Pico (2026-12-26), en `fase-2`:** con la 02, están las seis de la Pico, en 2D y 3D. Los temas de la 03 a la 06 y sus montajes los propuso Claude; en Penpot solo estaban las dos primeras.
- 01 «Conoce tu placa» (se explora, como la del Uno), 03 botón (`if`), 04 perilla y brillo (ADC y PWM), 05 servo (`def` y `for`), 06 DHT11 (`import` y `try`). Cada una enseña algo más de Python.
- La 03 y la 04 montan el LED igual que la 02 y comparten sus avisos (`PICO_LED` en `led-help.ts`). El servo va a VBUS (5 V); la perilla y el DHT11, a 3V3: con VBUS no se ejecuta y se explica.
- `pico.test.ts` corre cada programa con MicroPython y su circuito. Los textos de los objetivos dicen «consola» o «monitor serial» según la placa (`goalText`).
- El objetivo de la perilla pide los dos extremos del brillo, cada uno con la perilla hacia su lado: al arrancar, el LED también está apagado.
- Con la placa al lado, los cables de un sensor bajan por el protoboard: por arriba quedaban detrás de él.

**Lección 08 del Uno (2026-12-26), en `fase-2`:** «Temperatura y humedad», con el DHT11, en 2D y 3D. Con ella están las ocho del Uno. Sensor en las columnas 8 a 11, DATA en el pin 2. Se completa al cambiar las dos medidas y verlas en el monitor (en una línea o en dos).
- La temperatura (0 a 50 °C) y la humedad (20 a 90 %) se eligen en el menú del sensor. Montaje propuesto por Claude; el dibujo del sensor sale de Penpot.
- El DHT11 funciona en las tres placas (`sim/src/dht.ts`): responde bit a bit a la librería DHT de Adafruit y al módulo `dht` de MicroPython. Uno por circuito.
- Avisos: sin corriente, sin señal, DATA en otro pin, corriente al revés, y 5 V en una placa de 3,3 V.
- Simplificación: aquí la línea se mantiene en alto sola. En la realidad la mantiene una resistencia de unos 5 kΩ. En el Uno y el ESP32 la librería activa además la interna; MicroPython en la Pico, no. Desde el 2027-01-01 lo avisan la teoría de las tres lecciones («Con un sensor de verdad») y la ficha del componente.
- Simplificación: aquí la medida cambia de golpe. El sensor real tarda de 6 a 10 segundos y entrega la medida anterior.
- Los dos compiladores traen `DHT.h` (1.4.7) y `Adafruit_Sensor.h` (1.2.0).
- En el móvil, los menús con barras (HC-SR04 y DHT11) van abajo: arriba tapaban el interruptor 2D/3D.

**Lección 01 del Uno (2026-12-26), en `fase-2`:** «Conoce tu placa», en 2D y 3D. No se arma nada: se buscan siete partes de la placa (USB, cerebro, 5V, GND, pin 13, un pin analógico y el LED «L») y se ejecuta el primer programa, que saluda por el monitor y hace parpadear el LED «L». Es una propuesta de Claude: Penpot solo trae el título y «Pines, alimentación y USB · 15 min».
- Un paso puede pedir encontrar una parte (`finds`). Pasar por encima explica qué es; solo cuenta tocarla. Con ratón, dedo o teclado (flechas y Enter).
- Una lección con `finds` muestra la placa sola, más grande, sin protoboard ni cajón de piezas. `bench/useTour.ts` es la lógica y `bench/places.ts` dice dónde está cada parte de las tres placas; el encuadre está en `Flat.tsx` (`ALONE`) y en `space/models.ts` (`alone`).
- Lo encontrado se guarda en el progreso (`found`). Los archivos exportados antes siguen sirviendo.
- El LED de la placa tiene ahora un resplandor al encender, en 2D (Uno) y en 3D (las tres placas).

**Lección 03 del Uno (2026-12-26), en `fase-2`:** «Semáforo con tres LED», en 2D y 3D. LED rojo, amarillo y verde en los pines 13, 12 y 11, una resistencia para cada uno cruzando el canal y un GND compartido con dos puentes. Se completa al ver rojo, verde y amarillo en ese orden, uno a la vez. Es un montaje propuesto por Claude: Penpot solo trae el título y «3 LED · 3 resistencias».
- Un LED puede ser rojo, amarillo o verde. En las lecciones con varios colores (`uses.lights`) el cajón muestra uno por color y los avisos dicen cuál falla; en las demás, el color no importa.
- Un paso puede poner varias cosas (`adds` admite una lista); «Muéstrame cómo» enseña solo las que faltan.
- La resistencia también tiene «Girar» (o la tecla G): acostada, o de pie sobre el canal.
- Un cable entre dos agujeros se ve negro si está unido a GND, y rojo si está unido a la corriente.

**Lecciones 04 a 07 del Uno (2026-12-26), en `fase-2`:** «Botón que enciende», «Perilla y brillo», «Mide una distancia» y «Mueve un servo», en 2D y 3D.
- Cada lección declara en qué pines espera sus piezas (`uses`) y qué debe verse para terminarla (`goal`): pulsar y soltar el botón, llevar la perilla de tope a tope, que el monitor muestre la distancia después de mover el objeto, que el servo vaya a 180 y vuelva. Están en `packages/lessons/src/goal.ts`.
- Avisos nuevos: pieza en otro pin, «TRIG y ECHO están al revés», «Al botón le falta GND». Si la pieza es de la lección, «Muéstrame cómo» lleva al paso que lo arregla. Un pin al aire no deja terminar la lección.
- Al completar una lección sale «Siguiente lección». En orden: de la 01 a la 08.
- Para sumar una lección: su carpeta en `packages/lessons/src` (`lesson.ts` y el programa), `tools/compile-sketches.sh /uno-XX/`, exportarla en `index.ts` y añadirla en `apps/web/src/lib/lessons.ts`. `uno.test.ts` corre la solución con su programa real.

**Piezas nuevas (2026-12-26), en `fase-2`:** botón, potenciómetro de 10 kΩ, HC-SR04 y servo SG90, en las tres placas, en 2D y 3D.
- Con el programa corriendo, el botón se pulsa y la perilla se gira con ratón, dedo o teclado. La distancia del sensor se elige en su menú (2 a 400 cm). El servo gira a la velocidad del real y muestra su ángulo.
- `core-circuit` resuelve los voltajes del protoboard con todas las piezas; `sim/src/harness.ts` los lleva a los pines y mueve los servos. El brillo del LED sigue al PWM y a las resistencias.
- Avisos nuevos: 5 V en un pin de 3,3 V (ECHO en ESP32 y Pico), cortos por el botón o la perilla, corriente al revés, piezas a medio conectar y pin de botón al aire (`INPUT_PULLUP`). Textos en `lessons/src/parts-help.ts`, comunes a todas las lecciones.
- El botón va siempre sobre el canal. El servo se conecta con un enchufe clavado en el protoboard y su cuerpo se mueve por el tapete: en Penpot los cables llegan directo.
- Límites: un solo HC-SR04 por circuito; en el ESP32 un pin digital al aire no da lecturas al azar (el analógico sí); el compilador del ESP32 no trae `ESP32Servo`, así que allí el servo va con `ledcAttach` y `ledcWrite`.

**ESP32 en la app (2026-12-26), en local:** lección 02 del ESP32, «LED en el GPIO 23», en 2D y 3D.
- Programas de Arduino sin modificar, en el navegador y a la hora real. Al abrir la lección descarga unos 2,1 MB (comprimido); el navegador los guarda.
- Compilador propio: `npm run compiler -- esp32`, en otro contenedor sin red. La primera vez descarga unos 2 GB; la imagen queda en 1,5 GB. Compila en unos 5 s. La lección funciona sin él mientras no se cambie el código.
- De librerías, solo `DHT.h`: ni WiFi ni Servo. Los errores graves (dividir entre cero, reinicios) se explican en el monitor serial.
- Motor y archivos del chip en `packages/sim/firmware/esp32`, con sus licencias; se reconstruyen con `tools/esp32-engine/build.sh`.
- Límite conocido: una función que se llama a sí misma sin parar deja el programa quieto, sin aviso (ADR 0003).

**Pico en la app (2026-12-26), en local:** lección 02 de la Pico, «LED en GP15 con MicroPython», en 2D y 3D.
- El código corre en el navegador con MicroPython oficial: sin compilador ni servidor propio. La primera vez descarga unos 300 kB y después el navegador los guarda.
- Los errores de Python salen en español con su línea, también los que aparecen a mitad del programa. Si el programa termina, se avisa.
- Cada placa cumple la misma interfaz (`packages/sim/src/machine.ts`) y corre en su propio Worker. Para sumar una placa: sus voltajes y pines en `core-circuit`, su motor en `sim`, su dibujo en `bench/pieces.tsx` y `bench/points.ts`, y su modelo en `space/models.ts`.
- Pantalla «Rutas de lecciones»: es la página de entrada. Direcciones: `#/rutas/pico`, `#/uno-02`, `#/esp32-02`, `#/pico-02`. Lo que no existe aún dice «Próximamente».
- MicroPython y el arranque de la placa están en `packages/sim/firmware`, con sus licencias. `tools/pico-firmware.mjs` los regenera. **Revisar la licencia de `mufplib`** (parte del arranque) antes de un uso comercial.
- En 3D las regletas de la Pico son más bajas que las reales, para no tapar la placa.

**Lección 02 del Uno (fase 1):** `apps/web`, con `packages/{core-circuit,sim,lessons}`. `npm install`, `npm run dev`.
- Cablear con ratón, dedo o teclado; ejecutar; monitor serial en los dos sentidos; error sin resistencia y otros ocho.
- Escritorio, 1366x640, móvil y tema oscuro. El circuito y el avance se guardan en `localStorage`.
- `npm test`: reglas eléctricas, motor y lección. `npm run test:e2e`: 7 recorridos de la lección 01 del Uno, 16 de la 02, 12 de las 03 a 08, 7 de la 02 del ESP32, 9 de sus demás lecciones, 7 de la 02 de la Pico, 10 de sus demás lecciones, 24 de Robótica (7 en `robot-04.test.mjs` y 6 en `robot-05.test.mjs`), 7 del inicio y los componentes, 5 de unirse a una clase, 6 del panel del profesor, 4 sin internet y 5 de las piezas en Chrome, y 15 pruebas de los dos compiladores (antes, `npm run compiler` y `npm run compiler -- esp32`). Van de dos en dos archivos: con más, el equipo se satura y fallan por tiempo.
- `tools/compile-sketches.sh` recompila los `.ino` (usa las imágenes de los dos compiladores).
- Se usan workspaces de npm, no pnpm: pnpm no está instalado.
- Falta la prueba de aceptación de la fase 1: que un estudiante la termine sin ayuda.

**Mover y doblar (2026-12-25):** las piezas se arrastran o van con Mayús+flechas; la resistencia gira por sus patas; los cables se doblan arrastrándolos (hasta 12 dobleces) y sus extremos se reconectan.

**Fase 2 (2026-12-25), en local:**
- `apps/compiler`: servicio con arduino-cli. `npm run compiler` lo arranca en Docker; Vite le pasa `/api` por el socket `.run/compilador.sock`. Compila en 1 a 2 s y guarda en memoria lo ya compilado.
- Aislamiento: **sin red** (solo se le habla por el socket), sin privilegios, disco de solo lectura con `/tmp` temporal, límites de CPU, memoria, procesos y tiempo, solo Servo, DHT y librerías básicas, 120 peticiones por minuto e IP (la que anota el proxy, no la que diga el navegador).
- Editor con CodeMirror: errores en español con su línea, Restaurar, y el código cambiado se guarda. Sin servidor, el programa original de la lección sigue funcionando.
- Exportar e importar progreso en Ajustes. Un archivo se acepta entero o se rechaza; importar nunca ejecuta el código.

**Vista 3D (2026-12-25):** interruptor 2D/3D sobre el tapete; se recuerda la elección. `apps/web/src/space`, con three.js (se descarga solo al pasar a 3D, unos 160 kB).
- Referencia del usuario: learn-esp32.vercel.app. Modelos y textos propios, hechos con código y a escala.
- Al pasar el cursor (o tocar, o con el teclado) se explica cada pin, agujero, componente y cable. En el protoboard se iluminan los cinco agujeros unidos.
- Se arma igual que en 2D: `bench/useBench.ts` tiene la lógica común; `Flat.tsx` y `Space.tsx` solo dibujan. Arrastrar el fondo gira, botón derecho o Mayús desplaza, rueda o dos dedos acercan, Q y E giran.
- El botón RESET de la placa reinicia el programa en marcha.
- Están las tres placas: Uno, ESP32 y Pico.
- Falta medirlo en un equipo modesto con gráfica integrada.

**Prueba S2, Pico (2026-12-26): pasa.** MicroPython oficial en el navegador, 301 kB y 90 ms de arranque; sin servidor. Ver `docs/adr/0002-motor-pico.md`. Ya está en la app.

**Prueba S3, ESP32 (2026-12-26): pasa; puede entrar en la v1.** Programas de Arduino sin modificar en el navegador, en tiempo real. Ver `docs/adr/0003-motor-esp32.md`. Ya está en la app. La imagen local `lm-s3-compiler` (7,2 GB) solo la usa la prueba: se puede borrar.

**Pruebas automáticas (2027-01-01), a petición del usuario:** `.github/workflows/pruebas.yml` corre en GitHub las 182 pruebas internas y los 134 recorridos en cada subida a `fase-2` o `main`.
- **Los tres servicios de Railway esperan el resultado** («Wait for CI»). Comprobado: con la corrida sin terminar bien, la versión queda en `SKIPPED` y la página sigue en la anterior. Repetir después la corrida no se probó como forma de publicar: subir otro cambio sí lo hace.
- Van en siete grupos a la vez. Al crear un archivo en `tests/e2e` hay que sumarlo a un grupo; si falta, las pruebas fallan y lo dicen.
- Los compiladores se construyen una vez y quedan guardados en GitHub; se rehacen si cambia `apps/compiler`. Construidos desde cero, todo tardó 8 minutos.
- Si un recorrido falla, sus capturas quedan en la corrida durante 7 días.
- Las acciones van fijadas por su commit. Al actualizarlas, cambiar también el número que está al lado.

**Compiladores en Railway (2026-12-28):** servicios `compilador-uno` y `compilador-esp32`, en el mismo proyecto que la página.
- **Sin dirección pública, y así deben seguir:** solo se llega por la página (`/api/compilar` y `/api/esp32/compilar`), que les habla por la red privada. Por eso creen en la dirección que anota la página (`BEHIND_PROXY=1`): con ella se cuenta el límite de 120 peticiones por minuto y persona. Comprobado que no se esquiva inventando cabeceras.
- Topes: 1 procesador y 0,75 GB el del Uno; 2 procesadores y 1,5 GB el del ESP32. **No ponerles ninguna clave:** en Railway tienen red y pueden escribir en su disco, a diferencia de los locales. El código de los estudiantes se compila allí, pero no se ejecuta.
- Se duermen tras 5 a 10 minutos sin tráfico. La primera petición los despierta y Caddy espera hasta 25 s. La página les avisa (`wake` en `apps/web/src/lib/compile.ts`) al abrir una lección del Uno o del ESP32 y cuando cambia el código, como mucho cada 4 minutos.
- El núcleo se compila al construir la imagen (`apps/compiler/src/prepare.ts`) y se guarda en `listo.tar`; al arrancar solo se descomprime. Antes se compilaba al arrancar: con 2 procesadores, el del ESP32 no llegaba a arrancar.
- Al despertar, cada uno hace una compilación de práctica para leer el compilador del disco. Solo atiende cuando está listo; mientras tanto, Caddy reintenta.
- **Medido en Railway (2026-12-29), desde este equipo:** dormidos y ejecutando de inmediato, 5,6 s el Uno y 11 s el ESP32. Despiertos, 1 a 1,5 s y 4,5 a 7 s. Seis programas distintos a la vez en el ESP32: el último esperó 13,6 s. Treinta distintos a la vez en el Uno (2027-01-02): todos bien, el último a los 13 s. Con más de 32 a la vez, el resto recibe «El compilador está ocupado» y debe ejecutar otra vez. Antes de la compilación de práctica, tras 12 horas dormido, el primero del ESP32 tardó 27 s.
- Se construyen solos al subir a `fase-2`, pero únicamente si cambia algo de `apps/compiler`.
- **Gasto:** alerta por correo cuando el uso del mes de toda la cuenta llegue a US$5 (`railway usage limit status`). Sin corte automático, porque apagaría también los otros proyectos.
- Tarifas: memoria US$10 por GB al mes, procesador US$20 por núcleo al mes, tráfico de salida US$0,05 por GB (docs.railway.com/pricing/plans). El plan Hobby cuesta US$5 e incluye US$5 de uso. Estimado para los dos: menos de US$1 al mes. Si alguien los hiciera trabajar sin parar todo el mes, los topes lo dejan en unos US$60 de procesador y hasta US$22 de memoria, más el tráfico.

**Limitaciones a propósito:** están las ocho lecciones del Uno, las seis del ESP32, las seis de la Pico y las cinco de Robótica. En la Pico no se probó guardar archivos, `machine.Timer` ni el segundo núcleo.

**Repositorio:** github.com/mauriciomartinez0/learn-micro (ramas `main` y `fase-2`). El trabajo y la publicación en Railway siguen en `fase-2`; `main` es la portada de GitHub y se igualó a ella el 2027-01-01, a petición del usuario. **GitHub lo muestra como público** (visto el 2026-12-25), aunque aquí constaba como privado: el usuario debe decidir.

**Versión 2, cuentas y panel del profesor (2027-01-02, a petición del usuario): programada, sin publicar.** Servidor en `apps/classroom`; decisiones en `docs/adr/0004-cuentas.md`.
- **Para verla en este equipo:** `npm run clases`. Trae una clase inventada, no pide Google y al cerrarla se pierde todo.
- La página publicada no cambia: sin `AULA=1` no muestra las clases.
- **Estudiante** (`apps/web/src/clase`, `lib/account.ts`): se une en `#/clase` con código, apodo o número de lista, y PIN. Su avance se guarda solo en la cuenta y, sin conexión, espera en el navegador. El avance sin cuenta queda aparte: al entrar se pregunta si es suyo. Ve lo asignado en el inicio y en las tarjetas, y al terminar una lección puede entregarla y leer la respuesta.
- **Profesor** (`apps/web/src/profe`, se descarga aparte), en `#/profe`: mis clases, crear clase y su código, resumen por lección, detalle de un estudiante (circuito y código en solo lectura, errores, nota privada, restablecer PIN), asignar, entregas y ajustes (CSV, quitar, archivar, borrar).
- **En Railway (2027-01-02, autorizado por el usuario): servicio `cuentas`** (`4a0a8637-3e75-44b4-96d7-a6aa2bd70d02`), en el mismo proyecto, con el disco `cuentas-datos` de 1 GB en `/data`. Sin dirección pública, y así debe seguir: la página llega a él por la red privada (`/api/aula/*` en el `Caddyfile`). Topes: 1 procesador y 0,5 GB. Se duerme sin uso. Costo estimado: como mucho US$0,50 al mes.
- Sus claves (`PEPPER`, y luego `GOOGLE_ID`, `GOOGLE_SECRET` y `TEACHERS`) las pone el usuario. **`PEPPER` no se puede cambiar ni perder:** todos los PIN dejarían de servir.
- Distinto de Penpot: el código se ve siempre en la barra de la clase; en una entrega no sale el monitor serial, porque no se guarda; el aviso de la entrega dice si el circuito es el de la lección, no si «coincide con el código»; las lecciones muestran sus piezas en vez de los minutos; se asigna a toda la clase, no a un grupo.
- El profesor entra con Google, probado solo con un Google de mentira. Falta que el usuario cree la credencial (paso a paso con él, al publicar).
- Pruebas: 20 del servidor dentro de `npm test`, y `clase` y `profe` en `tests/e2e`, con el servidor de verdad y la base en memoria (`aula.mjs`).

## Próximos pasos
0. Publicar la versión 2: credencial de Google con el usuario, comprobar que `cuentas` se duerme teniendo disco y, al final, encender las clases en la página (`AULA=1`). Antes de usarla con menores: permiso del colegio y las familias, y un texto claro de qué se guarda.
1. De la fase 5 de `PLAN.md` solo queda el piloto con un grupo (probar la página con estudiantes). **El usuario lo dejó para más adelante (2027-01-02): no insistir.** Las hojas están en `docs/piloto` (`guia.pdf` y `estudiantes.pdf`; los HTML dicen cómo rehacerlas). Los tiempos y los límites para decidir son propuesta de Claude. No subir las hojas llenas: el repositorio es público.
2. Comparar al menos una lección por placa con piezas reales, como pide `PLAN.md`. **El usuario no tiene piezas** (2027-01-01): queda para cuando alguien las tenga, por ejemplo en el piloto. Mientras tanto se cotejó con los documentos de los fabricantes. Se hace con la guía `docs/COMPARAR-CON-PLACAS.md` (servo en el Uno, perilla en el ESP32, DHT11 en la Pico). Con sus resultados se ajusta el simulador; lo más dudoso es la lectura del ESP32 de 2,5 V en adelante, y que sin cable en D34 aquí lee 0 fijo.
3. Revisar en Railway el gasto real de los compiladores tras unas semanas de uso.

No hacer público el repositorio sin que el usuario lo pida.

## Pendientes
**Diseño, v1:** botón de cerrar en Ajustes móvil; confirmación de "Borrar progreso"; modo oscuro de las pantallas nuevas; aviso "va más lenta que la realidad"; calendario y menús desplegados (panel v2).
**Diseño, v2:** código temporal y espera creciente del PIN (Penpot aún muestra el flujo anterior); apodo ocupado; datos de ejemplo contradictorios entre P4 y P7a.
**Riesgos:** nombre "Learn Micro" sin comprobar dominio ni marca; SG90, DHT11 y ESP32 DevKit V1 cotejados solo con documentos, no con piezas; privacidad de menores por revisar antes de la v2.
**Usuario:** ajustar lecciones y tiempos (8/6/6/5 son propuesta).
