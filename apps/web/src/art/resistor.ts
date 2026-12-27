/** Nombre y tono de cada franja de una resistencia, del 0 al 9. */
const DIGITS: [string, string][] = [
  ['negro', '#1c2225'], ['marrón', '#7a4a21'], ['rojo', '#d32f2f'], ['naranja', '#f0781e'], ['amarillo', '#f2c230'],
  ['verde', '#2e8b57'], ['azul', '#1f6fd0'], ['violeta', '#7b3fa0'], ['gris', '#8d989c'], ['blanco', '#ffffff'],
];
/** Las tres franjas que dicen el valor: dos cifras y cuántos ceros siguen. La cuarta, dorada, es la tolerancia. */
export function bands(ohms: number) {
  const s = String(Math.round(ohms)).padEnd(2, '0');
  const all = [Number(s[0]), Number(s[1]), Math.min(9, s.length - 2)].map((d) => DIGITS[d]);
  return { tones: all.map(([, tone]) => tone), names: `${all[0][0]}, ${all[1][0]} y ${all[2][0]}` };
}
