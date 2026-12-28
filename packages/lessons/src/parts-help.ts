import { gpioNumber, type BoardId, type Issue, type Part, type PartIssueCode } from '@learn-micro/core-circuit';
import type { Help } from './index.ts';

/** Cómo se llaman en cada placa la salida de 5 V, la que usan sus pines y un pin que mide voltajes. */
const PINS: Record<BoardId, { five: string; own: string; volts: string; analog: string }> = {
  uno: { five: '5V', own: '5V', volts: '5 V', analog: 'A0' },
  esp32: { five: 'VIN', own: '3V3', volts: '3,3 V', analog: 'D34' },
  pico: { five: 'VBUS', own: '3V3', volts: '3,3 V', analog: 'GP26' },
};
const PART_CODES: PartIssueCode[] = ['button-short', 'pot-short', 'over-voltage', 'power-reversed', 'no-power', 'no-signal', 'part-wrong-pin', 'button-no-ground', 'sonar-swapped', 'lines-swapped', 'weak-echo', 'buzzer-reversed'];
export const isPartIssue = (i: Issue): i is Issue & { code: PartIssueCode } => (PART_CODES as string[]).includes(i.code);

/** Explica lo que le pasa a un botón, una perilla, un sensor, un servo, un zumbador o el controlador del carro. Vale para cualquier lección. */
export function partHelp(i: Issue & { code: PartIssueCode }, kind: Part['kind'] | undefined, board: BoardId): Help {
  const { five, own, volts, analog } = PINS[board];
  switch (i.code) {
    case 'button-short': return {
      title: 'El botón hace un cortocircuito',
      body: `Al pulsarlo, ${i.pin} quedaría unido directo con GND o con otra salida, sin nada en medio. En una placa real podría dañarla.`,
      fix: 'Une un lado del botón con un pin digital, no con la corriente.',
    };
    case 'pot-short': return {
      title: 'La perilla puede hacer un cortocircuito',
      body: 'La pata de en medio está unida a la corriente o a GND. Al girar hasta el tope, los dos quedarían unidos.',
      fix: 'La pata de en medio va a un pin que mida voltajes. La corriente y GND van en las de los lados.',
    };
    case 'over-voltage': return {
      title: `Demasiado voltaje para el pin ${i.pin}`,
      ...(kind === 'sonar' ? {
        body: 'ECHO responde con 5 V, y los pines de esta placa solo soportan 3,3 V.',
        fix: 'Pon una resistencia de 1 kΩ entre ECHO y el pin, y otra de 2 kΩ entre el pin y GND: el voltaje baja a 3,3 V.',
      } : kind === 'dht' ? {
        body: 'El DHT11 responde con el mismo voltaje que recibe, y los pines de esta placa solo soportan 3,3 V.',
        fix: `Une VCC con ${own} en vez de ${five}: también funciona.`,
      } : kind === 'line' ? {
        body: 'El sensor responde con el mismo voltaje que recibe, y los pines de esta placa solo soportan 3,3 V.',
        fix: `Une VCC con ${own} en vez de ${five}: también funciona.`,
      } : { body: 'Le pueden llegar 5 V, y los pines de esta placa solo soportan 3,3 V.', fix: `Usa la salida 3V3 en vez de ${five}.` }),
    };
    case 'power-reversed': return kind === 'driver' ? {
      title: 'Hay corriente en el GND del controlador', body: `Ese punto es el 0 V de la batería. Unido a ${five}, dañaría la placa.`, fix: 'Une el GND del controlador con el GND de la placa.',
    } : {
      title: kind === 'servo' ? 'El servo está conectado al revés' : 'El sensor está conectado al revés',
      body: 'La corriente entra por donde debería salir. Una pieza real se quemaría.',
      fix: kind === 'servo' ? `El cable rojo va a ${five} y el café a GND.` : kind === 'dht' ? `VCC, la primera pata, va a ${own}. La última va a GND.` : kind === 'line' ? `VCC, la primera pata, va a ${own}. La segunda va a GND.` : `VCC va a ${five} y GND a GND.`,
    };
    case 'no-power':
      if (kind === 'pot') return { title: 'A la perilla le falta un lado', body: `Para dar un voltaje entre 0 y ${volts}, necesita corriente en una pata de los lados y GND en la otra.`, fix: `Une una con ${own} y la otra con GND.` };
      if (kind === 'buzzer') return { title: 'Al zumbador le falta GND', body: 'La corriente entra por la pata larga (+), pero no tiene por dónde volver.', fix: 'Une la pata corta con GND.' };
      if (kind === 'driver') return { title: 'Falta unir los GND', body: 'La batería mueve los motores, pero el controlador no entiende las órdenes si no comparte el 0 V con la placa.', fix: 'Une el GND del controlador con el GND de la placa.' };
      if (kind === 'dht') return { title: 'Al sensor le falta corriente', body: `Necesita ${volts} y GND para medir.`, fix: `Une VCC, la primera pata, con ${own}. La última va a GND.` };
      if (kind === 'line') return { title: 'A un sensor de línea le falta corriente', body: `Cada uno necesita ${volts} y GND para alumbrar el piso.`, fix: `Une VCC, la primera pata, con ${own}. La segunda va a GND.` };
      return kind === 'servo'
        ? { title: 'Al servo le falta corriente', body: 'Necesita 5 V y GND para moverse.', fix: `Une el cable rojo con ${five} y el café con GND.` }
        : { title: 'Al sensor le falta corriente', body: 'Necesita 5 V y GND para medir.', fix: `Une VCC con ${five}, y su GND con el de la placa.` };
    case 'part-wrong-pin': {
      if (kind === 'driver') return {
        title: `${i.leg} está en otro pin`,
        body: i.pin ? `Va al pin ${i.pin}, pero el programa usa el ${i.expectedPin}: una rueda no hará lo que se le pide.` : `No llega a ningún pin, y el programa lo maneja desde el ${i.expectedPin}.`,
        fix: `Lleva ese cable al pin ${i.expectedPin}.`,
      };
      if (kind === 'line') {
        const side = i.side === 'right' ? 'derecho' : 'izquierdo';
        return i.pin
          ? { title: `El sensor ${side} está en otro pin`, body: `Su DO va al pin ${i.pin}, pero el programa lo lee en el ${i.expectedPin}.`, fix: `Mueve ese cable al pin ${i.expectedPin}.` }
          : { title: `Falta unir el pin ${i.expectedPin}`, body: `El programa lee ahí el sensor ${side}, y su DO no llega a ningún pin.`, fix: `Lleva ese cable al pin ${i.expectedPin}.` };
      }
      const what = kind === 'button' ? 'El botón' : kind === 'pot' ? 'La pata de en medio de la perilla' : kind === 'servo' ? 'La señal del servo' : kind === 'buzzer' ? 'La pata larga del zumbador' : `La pata ${i.leg} del sensor`;
      const does = kind === 'servo' ? 'mueve el servo desde' : kind === 'buzzer' ? 'hace sonar' : i.leg === 'TRIG' ? 'da la orden por' : i.leg === 'ECHO' ? 'escucha por' : i.leg === 'DATA' ? 'lee el sensor en' : 'lee';
      return i.pin
        ? { title: `${i.leg ? i.leg : kind === 'servo' ? 'El servo' : kind === 'buzzer' ? 'El zumbador' : kind === 'pot' ? 'La perilla' : 'El botón'} está en otro pin`, body: `${what} va al pin ${i.pin}, pero el programa ${does} el pin ${i.expectedPin}.`, fix: `Mueve ese cable al pin ${i.expectedPin}.` }
        : { title: `Falta unir el pin ${i.expectedPin}`, body: `${what} no llega a ningún pin, y el programa ${does} el pin ${i.expectedPin}.`, fix: `Lleva ese cable al pin ${i.expectedPin}.` };
    }
    case 'button-no-ground': return {
      title: 'Al botón le falta GND',
      body: `Al pulsarlo, el botón debe unir el pin ${i.pin} con GND. Así el programa nota la diferencia.`,
      fix: 'Une el otro lado del botón con GND.',
    };
    case 'sonar-swapped': return {
      title: 'TRIG y ECHO están al revés',
      body: `El programa da la orden por el pin ${i.expectedPin} y escucha por el ${i.pin}.`,
      fix: `TRIG va al pin ${i.expectedPin} y ECHO al ${i.pin}: cambia de sitio los dos cables.`,
    };
    case 'lines-swapped': return {
      title: 'Los sensores están cruzados',
      body: `El programa lee el izquierdo en el pin ${i.expectedPin} y el derecho en el ${i.pin}. Así, el carro giraría hacia el lado contrario.`,
      fix: 'Cambia de sitio los dos cables de señal.',
    };
    case 'buzzer-reversed': return {
      title: 'El zumbador está al revés',
      body: 'La corriente debe entrar por la pata larga (+). Al revés no suena.',
      fix: `La pata larga va al pin ${i.expectedPin}, y la corta, a GND.`,
    };
    case 'weak-echo': return {
      title: `Al pin ${i.pin} le llega poco voltaje`,
      body: 'Las resistencias bajan demasiado la respuesta de ECHO, y el pin no la distingue de un 0.',
      fix: 'La de 1 kΩ va entre ECHO y el pin, y la de 2 kΩ, entre el pin y GND.',
    };
    case 'no-signal':
      if (kind === 'button') return { title: 'El botón está a medio conectar', body: 'Las dos patas de un mismo lado ya están unidas por dentro. Al pulsarlo, el botón une un lado con el otro.', fix: 'Usa una pata de la izquierda y otra de la derecha.' };
      if (kind === 'buzzer') return { title: 'El zumbador está a medio conectar', body: 'Necesita las dos patas: la larga (+) recibe la corriente y la corta la devuelve.', fix: 'Une la larga con un pin digital y la corta con GND.' };
      if (kind === 'driver') return { title: 'Faltan cables de los motores', body: 'Cada motor necesita dos órdenes: el izquierdo, IN1 e IN2; el derecho, IN3 e IN4.', fix: 'Une cada una con su propio pin digital.' };
      if (kind === 'pot') return { title: 'Falta la pata de en medio', body: 'Es la que cambia de voltaje al girar la perilla.', fix: `Únela con un pin que mida voltajes, como ${analog}.` };
      if (kind === 'dht') return { title: 'Al sensor le falta la señal', body: 'Por DATA, la segunda pata, el programa pide la medida y el sensor responde.', fix: 'Únela con un pin digital.' };
      if (kind === 'line') return { title: 'A un sensor de línea le falta la señal', body: 'Por DO, la tercera pata, avisa si ve negro o blanco.', fix: 'Únela con un pin digital.' };
      return kind === 'servo'
        ? { title: 'Al servo le falta la señal', body: 'Por el cable naranja le llega la orden de girar.', fix: 'Únelo con un pin digital.' }
        : { title: 'Al sensor le falta una señal', body: 'TRIG recibe la orden de medir, y ECHO responde.', fix: 'Une cada uno con su propio pin digital.' };
  }
}

/** Un botón sin resistencia: suelto, el pin lee cualquier cosa. */
export function floatingHelp(board: BoardId, pin: string): Help {
  const n = gpioNumber(pin)!;
  const code = board === 'pico' ? `Pin(${n}, Pin.IN, Pin.PULL_UP)` : `pinMode(${board === 'uno' && n >= 14 ? `A${n - 14}` : n}, INPUT_PULLUP)`;
  return {
    title: `El pin ${pin} está al aire`,
    body: 'Con el botón suelto, nada le dice al pin si está en alto o en bajo, y lee cualquier cosa.',
    fix: board === 'esp32' && n >= 34 ? 'Este pin no tiene resistencia interna: usa otro, como D4.' : `Une el otro lado del botón con GND y usa ${code}. Pulsado se lee bajo.`,
  };
}
