import type { BoardId } from '@learn-micro/core-circuit';
import { esp3201, esp3202, esp3203, esp3204, esp3205, esp3206, pico01, pico02, pico03, pico04, pico05, pico06, robot01, robot02, robot03, robot04, robot05, uno01, uno02, uno03, uno04, uno05, uno06, uno07, uno08, type Lesson } from '@learn-micro/lessons';
import type { Program } from '@learn-micro/sim';
import holaCode from '@learn-micro/lessons/uno-01/hola.ino?raw';
import unoCode from '@learn-micro/lessons/uno-02/parpadeo.ino?raw';
import semaforoCode from '@learn-micro/lessons/uno-03/semaforo.ino?raw';
import botonCode from '@learn-micro/lessons/uno-04/boton.ino?raw';
import brilloCode from '@learn-micro/lessons/uno-05/brillo.ino?raw';
import distanciaCode from '@learn-micro/lessons/uno-06/distancia.ino?raw';
import servoCode from '@learn-micro/lessons/uno-07/servo.ino?raw';
import climaCode from '@learn-micro/lessons/uno-08/clima.ino?raw';
import holaHex from '@learn-micro/lessons/uno-01/hola.hex?url';
import parpadeoHex from '@learn-micro/lessons/uno-02/parpadeo.hex?url';
import semaforoHex from '@learn-micro/lessons/uno-03/semaforo.hex?url';
import botonHex from '@learn-micro/lessons/uno-04/boton.hex?url';
import brilloHex from '@learn-micro/lessons/uno-05/brillo.hex?url';
import distanciaHex from '@learn-micro/lessons/uno-06/distancia.hex?url';
import servoHex from '@learn-micro/lessons/uno-07/servo.hex?url';
import climaHex from '@learn-micro/lessons/uno-08/clima.hex?url';
import espHolaCode from '@learn-micro/lessons/esp32-01/hola_esp32.ino?raw';
import espParpadeoCode from '@learn-micro/lessons/esp32-02/parpadeo_esp32.ino?raw';
import espBotonCode from '@learn-micro/lessons/esp32-03/interruptor_esp32.ino?raw';
import espBrilloCode from '@learn-micro/lessons/esp32-04/brillo_esp32.ino?raw';
import espDistanciaCode from '@learn-micro/lessons/esp32-05/distancia_esp32.ino?raw';
import espAlarmaCode from '@learn-micro/lessons/esp32-06/alarma_esp32.ino?raw';
import espHolaBin from '@learn-micro/lessons/esp32-01/hola_esp32.bin?url';
import espParpadeoBin from '@learn-micro/lessons/esp32-02/parpadeo_esp32.bin?url';
import espBotonBin from '@learn-micro/lessons/esp32-03/interruptor_esp32.bin?url';
import espBrilloBin from '@learn-micro/lessons/esp32-04/brillo_esp32.bin?url';
import espDistanciaBin from '@learn-micro/lessons/esp32-05/distancia_esp32.bin?url';
import espAlarmaBin from '@learn-micro/lessons/esp32-06/alarma_esp32.bin?url';
import picoHola from '@learn-micro/lessons/pico-01/main.py?raw';
import picoParpadeo from '@learn-micro/lessons/pico-02/main.py?raw';
import picoBoton from '@learn-micro/lessons/pico-03/main.py?raw';
import picoBrillo from '@learn-micro/lessons/pico-04/main.py?raw';
import picoServo from '@learn-micro/lessons/pico-05/main.py?raw';
import picoClima from '@learn-micro/lessons/pico-06/main.py?raw';
import reversaCode from '@learn-micro/lessons/robot-01/reversa.ino?raw';
import barreraCode from '@learn-micro/lessons/robot-02/barrera.ino?raw';
import carroCode from '@learn-micro/lessons/robot-03/carro.ino?raw';
import esquivaCode from '@learn-micro/lessons/robot-04/esquiva.ino?raw';
import lineaCode from '@learn-micro/lessons/robot-05/linea.ino?raw';
import reversaHex from '@learn-micro/lessons/robot-01/reversa.hex?url';
import barreraHex from '@learn-micro/lessons/robot-02/barrera.hex?url';
import carroHex from '@learn-micro/lessons/robot-03/carro.hex?url';
import esquivaHex from '@learn-micro/lessons/robot-04/esquiva.hex?url';
import lineaHex from '@learn-micro/lessons/robot-05/linea.hex?url';

/** Lección con su programa inicial. `ready` lo da ya compilado; la Pico no lo necesita: ejecuta el código tal cual. */
export type Entry = { lesson: Lesson; original: string; ready?: () => Promise<Program> };
/** Se descarga una vez. Si falla, el próximo intento vuelve a pedirlo. */
function once(url: string) {
  let bytes: Promise<Uint8Array> | null = null;
  return () => (bytes ??= fetch(url).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); return new Uint8Array(await r.arrayBuffer()); })
    .catch((e) => { bytes = null; throw e; }));
}
const text = (url: string) => { const get = once(url); return () => get().then((b) => new TextDecoder().decode(b)); };
export const LESSONS: Record<string, Entry> = {
  'uno-01': { lesson: uno01, original: holaCode, ready: text(holaHex) },
  'uno-02': { lesson: uno02, original: unoCode, ready: text(parpadeoHex) },
  'uno-03': { lesson: uno03, original: semaforoCode, ready: text(semaforoHex) },
  'uno-04': { lesson: uno04, original: botonCode, ready: text(botonHex) },
  'uno-05': { lesson: uno05, original: brilloCode, ready: text(brilloHex) },
  'uno-06': { lesson: uno06, original: distanciaCode, ready: text(distanciaHex) },
  'uno-07': { lesson: uno07, original: servoCode, ready: text(servoHex) },
  'uno-08': { lesson: uno08, original: climaCode, ready: text(climaHex) },
  'esp32-01': { lesson: esp3201, original: espHolaCode, ready: once(espHolaBin) },
  'esp32-02': { lesson: esp3202, original: espParpadeoCode, ready: once(espParpadeoBin) },
  'esp32-03': { lesson: esp3203, original: espBotonCode, ready: once(espBotonBin) },
  'esp32-04': { lesson: esp3204, original: espBrilloCode, ready: once(espBrilloBin) },
  'esp32-05': { lesson: esp3205, original: espDistanciaCode, ready: once(espDistanciaBin) },
  'esp32-06': { lesson: esp3206, original: espAlarmaCode, ready: once(espAlarmaBin) },
  'pico-01': { lesson: pico01, original: picoHola },
  'pico-02': { lesson: pico02, original: picoParpadeo },
  'pico-03': { lesson: pico03, original: picoBoton },
  'pico-04': { lesson: pico04, original: picoBrillo },
  'pico-05': { lesson: pico05, original: picoServo },
  'pico-06': { lesson: pico06, original: picoClima },
  'robot-01': { lesson: robot01, original: reversaCode, ready: text(reversaHex) },
  'robot-02': { lesson: robot02, original: barreraCode, ready: text(barreraHex) },
  'robot-03': { lesson: robot03, original: carroCode, ready: text(carroHex) },
  'robot-04': { lesson: robot04, original: esquivaCode, ready: text(esquivaHex) },
  'robot-05': { lesson: robot05, original: lineaCode, ready: text(lineaHex) },
};

/** Dirección de la lección que sigue en la misma ruta, si ya existe. */
export function nextLesson(id: string) {
  const ids = Object.keys(LESSONS).filter((x) => x.split('-')[0] === id.split('-')[0]).sort();
  const next = ids[ids.indexOf(id) + 1];
  return next && `#/${next}`;
}

/** Lo que cambia en la pantalla según la placa. */
export const BOARD_UI: Record<BoardId, { short: string; console: string; pane: string; link: string; /** Pin del LED de la placa. */ lamp: string }> = {
  uno: { short: 'Arduino', console: 'Monitor serial', pane: 'Serial', link: '9600 baudios', lamp: '13' },
  esp32: { short: 'ESP32', console: 'Monitor serial', pane: 'Serial', link: '115200 baudios', lamp: 'D2' },
  pico: { short: 'Pico', console: 'Consola', pane: 'Consola', link: 'REPL por USB', lamp: 'GP25' },
};
