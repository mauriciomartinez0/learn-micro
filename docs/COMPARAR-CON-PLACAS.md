# Comparar con placas reales

Tres montajes, uno por placa, para saber si el simulador se porta como las piezas de verdad. Están elegidos para revisar también lo que falta confirmar con piezas físicas: el servo SG90, el sensor DHT11 y el orden de pines del ESP32.

Los valores de «En el simulador» salen de correr cada lección con su programa original (2027-01-01). Llena la columna «En la real» y anota también lo que te sorprenda, aunque no esté en la lista.

## Qué necesitas

| Placa | Piezas | Programa |
|---|---|---|
| Arduino Uno | Servo SG90 | [servo.ino](../packages/lessons/src/uno-07/servo.ino) |
| ESP32 DevKit V1 de 30 pines | LED, resistencia de 220 Ω, potenciómetro de 10 kΩ | [brillo_esp32.ino](../packages/lessons/src/esp32-04/brillo_esp32.ino) |
| Raspberry Pi Pico | Sensor DHT11 | [main.py](../packages/lessons/src/pico-06/main.py) |

Además: protoboard, cables y un cable USB de datos para cada placa. Con un multímetro la prueba del ESP32 dice mucho más, pero no es obligatorio.

- **Uno y ESP32:** con Arduino IDE. Si dice que falta `Servo.h`, instala la librería Servo. Para el ESP32, instala el paquete «esp32» de Espressif (el simulador usa el 4.0.0) y elige la placa «ESP32 Dev Module».
- **Pico:** con Thonny y MicroPython (el simulador usa el 1.29.0).

**Antes de cambiar un cable, desconecta el USB.** La única excepción es el cable de señal que cada tabla pide quitar al final: ese se suelta del lado de la placa con el programa corriendo, sin que la punta toque nada. Si algo se calienta o huele raro, desconecta y no sigas.

## 1. Arduino Uno: el servo

Lección: [Mueve un servo](https://learn-micro.up.railway.app/#/uno-07). Monitor serial a 9600.

| Cable del servo | Va a |
|---|---|
| Café | GND |
| Rojo | 5V |
| Naranja | Pin 6 |

El enchufe del servo es hembra: para clavarlo en el protoboard hacen falta tres pines o tres cables macho. Déjalo sin nada pegado al eje, salvo su aspa.

| Qué mirar | En el simulador | En la real |
|---|---|---|
| Colores de los cables | Café, rojo y naranja, en ese orden | |
| Orden de los mensajes | 0, 90 y 180 grados, uno por segundo | |
| Mensajes en 60 segundos | 60 | |
| Ángulo entre «0» y «180» | 180° justos | |
| Hacia dónde gira de 0 a 180, mirando el eje de frente | Al contrario de un reloj | |
| Tiempo de 180 a 0 (grábalo en cámara lenta) | 0,36 s | |
| ¿Zumba o tiembla en 0 o en 180? | No | |
| ¿La placa se reinicia? (vuelve a «0 grados» antes de tiempo) | No | |
| Quita el cable naranja: ¿qué pasa? | El servo se queda quieto y los mensajes siguen | |

Diferencias esperables: que el giro no llegue justo a 180° y que zumbe en los topes. Si golpea el tope con fuerza, desconecta.

## 2. ESP32: la perilla y el brillo

Lección: [Perilla y brillo](https://learn-micro.up.railway.app/#/esp32-04). Monitor serial a 115200.

**Primero, los pines.** Con el USB hacia abajo, compara lo impreso en tu placa, de arriba abajo:

- Izquierda: EN, VP, VN, D34, D35, D32, D33, D25, D26, D27, D14, D12, D13, GND, VIN
- Derecha: D23, D22, TX0, RX0, D21, D19, D18, D5, TX2, RX2, D4, D2, D15, GND, 3V3

¿Coinciden todos? ______ Si no, toma una foto de la placa por los dos lados.

**Luego, el montaje:**

| De | A |
|---|---|
| D23 | Resistencia de 220 Ω, y de ahí a la pata larga del LED |
| Pata corta del LED | GND |
| Un lado de la perilla | GND |
| Pata de en medio | D34 |
| El otro lado | **3V3** (nunca VIN: son 5 V y dañarían D34) |

| Qué mirar | En el simulador | En la real |
|---|---|---|
| Perilla en un tope | Lectura 0, brillo 0 | |
| Perilla en el centro | Lectura 1872, brillo 116 | |
| Perilla en el otro tope | Lectura 4095, brillo 255 | |
| ¿Llega a 0 y a 4095 antes del tope? | Sí, en los dos lados | |
| Sin tocarla, ¿cuánto baila la lectura? | Nada | |
| ¿El LED se apaga del todo en 0? | Sí | |
| Quita el cable de D34: ¿qué lee? | 0 fijo | |

**Con multímetro**, mide entre la pata de en medio y GND, y gira hasta cada voltaje:

| Voltaje | En el simulador | En la real |
|---|---|---|
| 0,5 V | 444 | |
| 1,0 V | 1065 | |
| 1,5 V | 1685 | |
| 2,0 V | 2306 | |
| 2,5 V | 2927 | |
| 2,8 V | 3427 | |
| 3,0 V | 3761 | |
| 3,2 V | 4095 | |

Diferencias esperables: que la lectura baile, que cambie cerca de un 10 % de una placa a otra y que, sin el cable, dé números al azar. De 2,5 V en adelante el simulador es aproximado: ahí es donde más sirven tus medidas.

## 3. Raspberry Pi Pico: el DHT11

Lección: [Temperatura y humedad](https://learn-micro.up.railway.app/#/pico-06). Mira la consola de Thonny.

| Pata del sensor | Va a |
|---|---|
| VCC (o +) | 3V3, pin 36 |
| DATA (o S, OUT) | GP15, pin 20 |
| GND (o −) | GND, pin 18 |

**Guíate por lo impreso en tu sensor, no por el orden del dibujo.** El simulador muestra el de cuatro patas; los que vienen en una plaquita tienen tres, y su orden cambia según el fabricante.

¿Cuál tienes? Cuatro patas ___ Plaquita de tres ___ Orden de sus patas: ______________

| Qué mirar | En el simulador | En la real |
|---|---|---|
| Forma del mensaje | `24 °C, 60 % de humedad` | |
| Primera medida después de ejecutar | A los 2,4 s | |
| Medidas en 60 segundos | 26 | |
| ¿Sale alguna vez «El sensor no responde»? | No | |
| Échale aliento: ¿cuánto tarda en subir la humedad? | Cambia en la medida siguiente | |
| Quita el cable de DATA | «El sensor no responde», y el programa sigue | |

Si tienes un termómetro cerca, anota cuánto marca: ______ °C. El DHT11 puede errar unos 2 °C y un 5 % de humedad.

**Si el de cuatro patas no responde**, pon una resistencia de 10 kΩ entre VCC y DATA y prueba otra vez. Anota si con ella funcionó: la lección no la pide, y habría que agregarla.

## Cómo decidir

| Resultado | Qué hacer |
|---|---|
| Igual, o solo con las diferencias esperables | La placa queda comprobada |
| Funciona, pero con otros números | Anota los números para ajustar el simulador |
| En la real no funciona y en el simulador sí | Es lo más importante: toma una foto del montaje y copia los mensajes |
| En la real hizo falta algo que la lección no dice | Anótalo para agregarlo a la lección |

Fecha: ____________ Quién lo hizo: ______________________________
