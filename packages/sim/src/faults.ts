import type { Fault } from './machine.ts';

/** Quita comentarios y textos, para mirar solo la forma de la línea. */
const bare = (line: string) => line.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|#.*/g, (m) => (m[0] === '#' ? '' : '""'));
const indent = (line: string) => /^[ \t]*/.exec(line)![0].replace(/\t/g, '    ').length;
const count = (line: string, chars: RegExp) => (line.match(chars) ?? []).length;
const OPENS_BLOCK = /^\s*(if|elif|else|while|for|def|class|try|except|finally|with)\b/;

/**
 * MicroPython solo dice «invalid syntax», y a veces señala la línea siguiente a la del error.
 * Aquí se miran los descuidos más comunes, en esa línea y en la anterior.
 */
function readSyntax(lines: string[], at: number): Fault | null {
  let before = at - 1;
  while (before > 0 && !bare(lines[before - 1] ?? '').trim()) before--;
  for (const n of [before, at]) {
    const line = bare(lines[n - 1] ?? '');
    if (!line.trim()) continue;
    if (/["']/.test(line.replaceAll('""', ''))) return { line: n, message: 'Faltan unas comillas: todo texto empieza y termina con ellas.' };
    if (count(line, /[([{]/g) > count(line, /[)\]}]/g)) return { line: n, message: 'Falta cerrar un paréntesis.' };
    if (count(line, /[([{]/g) < count(line, /[)\]}]/g)) return { line: n, message: 'Sobra un paréntesis, o falta abrirlo.' };
    if (OPENS_BLOCK.test(line) && !line.includes(':')) return { line: n, message: 'Faltan los dos puntos «:» al final de la línea.' };
  }
  const line = bare(lines[at - 1] ?? '');
  const last = bare(lines[before - 1] ?? '');
  if (before > 0 && last.trimEnd().endsWith(':') && indent(line) <= indent(last)) return { line: at, message: 'Falta la sangría: esta línea va dentro del bloque de arriba. Empieza con 4 espacios.' };
  if (/^\s*(if|elif|while)\b[^=]*[^=!<>]=[^=]/.test(line)) return { line: at, message: 'Para comparar se usan dos signos igual: «==».' };
  if (/^\s*print\s+\S/.test(line)) return { line: at, message: 'A «print» le faltan los paréntesis: print("hola").' };
  if (/^\s*else\s+if\b/.test(line)) return { line: at, message: 'En Python, «else if» se escribe «elif».' };
  return null;
}

type Rule = [RegExp, string | ((m: RegExpExecArray) => string)];
const RULES: Rule[] = [
  [/^NameError: name '(.+)' isn't defined/, (m) => `«${m[1]}» no existe. Revisa cómo está escrito: importan las mayúsculas.`],
  [/^NameError: local variable/, 'Esa variable se usa antes de darle un valor.'],
  [/^AttributeError: 'NoneType'/, 'Aquí no hay ningún objeto: el valor es None.'],
  [/^AttributeError: 'Pin' object has no attribute 'value'/, 'Para cambiar el pin, el valor va entre paréntesis: led.value(1).'],
  [/^AttributeError: (?:type object )?'(.+)'(?: object)? has no attribute '(.+)'/, (m) => `«${m[1]}» no tiene «${m[2]}». Revisa cómo está escrito.`],
  [/^ImportError: no module named '(.+)'/, (m) => `No existe el módulo «${m[1]}». Revisa cómo está escrito.`],
  [/^ImportError: can't import name (.+)/, (m) => `Ese módulo no tiene «${m[1]}». Revisa cómo está escrito.`],
  [/^IndentationError: unexpected indent/, 'Sobran espacios al principio de la línea.'],
  [/^IndentationError/, 'Los espacios del principio no coinciden con los de las líneas de arriba.'],
  [/^SyntaxError: 'return' outside function/, '«return» solo se usa dentro de una función.'],
  [/^SyntaxError: 'break'/, '«break» y «continue» solo se usan dentro de un bucle.'],
  [/^SyntaxError/, 'Algo está mal escrito aquí o en la línea de arriba. Revisa los paréntesis, las comillas y los dos puntos.'],
  [/^TypeError: function (?:takes|expected)/, 'Sobran o faltan datos entre los paréntesis.'],
  [/^TypeError: extra keyword/, 'Sobra un dato entre los paréntesis.'],
  [/^TypeError: unsupported types for \w+: '(.+)', '(.+)'/, (m) => (m[1] !== m[2] && (m[1] === 'str' || m[2] === 'str')
    ? 'No se puede operar un texto con un número. Usa str() o int() para convertirlo.' : 'Esa operación no se puede hacer con esos valores.')],
  [/^TypeError: '(.+)' object isn't callable/, 'Eso no es una función: no lleva paréntesis.'],
  [/^TypeError: '(.+)' object isn't iterable/, 'Eso no se puede recorrer con «for». ¿Falta range()?'],
  [/^TypeError/, 'Ese valor no es del tipo que se espera aquí.'],
  [/^ValueError: (?:invalid pin|unknown named pin)/, 'Ese pin no existe. La Pico tiene de GP0 a GP22, y de GP26 a GP28.'],
  [/^ValueError: Pin doesn't have ADC/, 'Ese pin no lee valores analógicos. Usa el 26, el 27 o el 28.'],
  [/^ValueError: invalid syntax for integer/, 'Ese texto no es un número entero.'],
  [/^ValueError: freq too/, 'Esa frecuencia no se puede usar.'],
  [/^ZeroDivisionError/, 'No se puede dividir entre cero.'],
  [/^IndexError/, 'Esa posición no existe: la lista es más corta. La primera posición es la 0.'],
  [/^KeyError: (.*)/, (m) => `El diccionario no tiene «${m[1]}».`],
  [/^MemoryError/, 'El programa necesita más memoria de la que tiene la Pico.'],
  [/^RuntimeError: maximum recursion/, 'La función se llama a sí misma sin parar.'],
  [/^AssertionError/, 'La condición de «assert» no se cumple.'],
];

/** Convierte el error de MicroPython en una línea del programa y una explicación. */
export function readFault(traceback: string, code: string): Fault {
  const rows = traceback.split(/\r?\n/).filter(Boolean);
  const line = Number([...traceback.matchAll(/File "<stdin>", line (\d+)/g)].at(-1)?.[1] ?? 1);
  const error = rows.at(-1) ?? '';
  if (error === 'SyntaxError: invalid syntax') { const f = readSyntax(code.split('\n'), line); if (f) return f; }
  for (const [pattern, message] of RULES) {
    const m = pattern.exec(error);
    if (m) return { line, message: typeof message === 'string' ? message : message(m) };
  }
  // Un error que no conocemos, o uno propio del estudiante: se muestra tal cual.
  return { line, message: error || 'El programa se detuvo por un error.' };
}
