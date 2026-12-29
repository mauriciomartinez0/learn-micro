import { TARGETS, type Target } from './boards.ts';

/** Lo que se comprueba y se traduce sin ejecutar el compilador. */
export type CodeError = { line: number; column: number; message: string };
export const MAX_SOURCE = 20_000;

/**
 * Comentarios, cadenas R"(…)", cadenas, letras y palabras, en el orden en que los lee gcc. Si aquí se entendiera distinto
 * dónde empieza un comentario, un `#include` podría quedar escondido. Una comilla sin cerrar llega hasta el final de la línea.
 */
const TOKENS = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|(?:u8|[uUL])?R"|"(?:[^"\\\n]|\\.)*(?:"|$)|'(?:[^'\\\n]|\\.)*(?:'|$)|\w+/gm;
/** Quita los comentarios, pero conserva los saltos de línea para no perder la cuenta. */
const strip = (s: string) => s.replace(TOKENS, (m) => (/^\/[/*]/.test(m) ? m.replace(/[^\n]/g, ' ') : m));

/**
 * Primer filtro, para dar un mensaje claro. No es la barrera de seguridad: esa es el contenedor,
 * que no tiene secretos, ni permisos, ni disco donde escribir.
 */
export function checkSource(source: string, { libraries, hint }: Pick<Target, 'libraries' | 'hint'> = TARGETS.uno): CodeError[] {
  const errors: CodeError[] = [];
  if (/\\\r?\n/.test(source)) {
    const line = source.slice(0, source.search(/\\\r?\n/)).split('\n').length;
    errors.push({ line, column: 1, message: 'No se admiten líneas que terminan en \\. Escribe todo en una sola línea.' });
  }
  // Lo que unas versiones de gcc leen de una forma y otras de otra. En una lección no hace falta.
  for (const { 0: token, index } of source.matchAll(TOKENS)) {
    const message = /^(?:u8|[uUL])?R"$/.test(token) ? 'Aquí no se admiten textos que empiezan con R". Usa comillas normales.'
      : /^\d/.test(token) && source[index + token.length] === "'" ? 'Escribe el número seguido, sin comillas en medio.' : null;
    if (message) { errors.push({ line: source.slice(0, index).split('\n').length, column: 1, message }); break; }
  }
  strip(source).split('\n').forEach((text, i) => {
    const directive = /^\s*(?:#|%:|\?\?=)\s*(\w*)\s*(.*)$/.exec(text);
    if (directive && /^(include|include_next|import|embed)$/.test(directive[1])) {
      const name = /^[<"]([^>"]+)[>"]\s*$/.exec(directive[2])?.[1];
      if (!name || !libraries.has(name)) {
        errors.push({ line: i + 1, column: 1, message: `Aquí no está la librería «${name ?? directive[2].trim()}». ${hint}` });
      }
    }
    // `##` une dos palabras en una: serviría para escribir las prohibidas por partes.
    const asm = /\b(?:asm|__asm|__asm__|_Pragma)\b|##|%:%:/.exec(text.replace(/"(?:[^"\\]|\\.)*"/g, ''));
    if (asm) errors.push({ line: i + 1, column: asm.index + 1, message: `«${asm[0]}» no se puede usar aquí.` });
  });
  return errors;
}

const RULES: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^expected (?:'[,;]' or )?'?;'? (?:before|at end)/, () => 'Falta un punto y coma (;) al final de esta línea.'],
  [/^expected '\}' at end of input/, () => 'Falta cerrar una llave }.'],
  [/^expected declaration before '\}'/, () => 'Sobra una llave }.'],
  [/^expected '\)' before/, () => 'Falta cerrar un paréntesis ).'],
  [/^expected primary-expression before/, () => 'Aquí falta un valor, o sobra un símbolo.'],
  [/^missing terminating (["'])/, () => 'Falta cerrar las comillas de este texto.'],
  [/^stray '(.+)' in program/, () => 'Hay un símbolo que el compilador no entiende. Suele pasar al copiar y pegar comillas o tildes.'],
  [/^'(.+)' was not declared in this scope/, (m) => `«${m[1]}» no existe. Revisa si está bien escrito: las mayúsculas importan.`],
  [/^'(.+)' does not name a type/, (m) => `«${m[1]}» no se puede usar aquí. ¿Va dentro de setup o de loop?`],
  [/^redefinition of '(.+)'/, (m) => `«${m[1]}» ya está definido más arriba.`],
  [/^too (few|many) arguments to function '(.+)'/, (m) => `${m[1] === 'few' ? 'Faltan' : 'Sobran'} valores entre los paréntesis de «${m[2].replace(/^.*?(\w+)\(.*$/, '$1')}».`],
  [/^assignment of read-only variable '(.+)'/, (m) => `«${m[1]}» es const: su valor no se puede cambiar.`],
];
export const translate = (message: string) => {
  const plain = message.replace(/[‘’]/g, "'").trim();
  for (const [re, say] of RULES) { const m = re.exec(plain); if (m) return say(m); }
  return `El compilador dice: ${plain.slice(0, 200)}`;
};

/** Nombre de la función que nadie escribió. El enlazador del Uno dice `loop'; el del ESP32, `_Z4loopv'. */
function missingFunction(line: string) {
  const name = /undefined reference to [`']([^']+)'/.exec(line)?.[1];
  const coded = /^_Z(\d+)(\w+)$/.exec(name ?? '');
  return coded ? coded[2].slice(0, Number(coded[1])) : /^\w+/.exec(name ?? '')?.[0];
}

/** Lee la salida de gcc. Solo se devuelve lo que se refiere al programa del estudiante. */
export function parseErrors(output: string, source: string): CodeError[] {
  const lines = source.split('\n');
  const errors: CodeError[] = [];
  const seen = new Set<number>();
  for (const raw of output.split('\n')) {
    const m = /programa\.ino:(\d+):(\d+): (?:fatal )?error: (.+)$/.exec(raw.trim());
    if (!m) {
      const name = missingFunction(raw);
      const needed = name === 'setup' || name === 'loop';
      const at = needed ? 0 : lines.findIndex((l) => new RegExp(`\\b${name}\\b`).test(l));
      // Si el nombre no está en el programa, el fallo no es del estudiante.
      if (!name || at < 0) continue;
      const message = needed ? `Falta la función ${name}(). Todo programa necesita setup y loop.` : `Usas la función «${name}», pero no está escrita en el programa.`;
      if (!errors.some((e) => e.message === message)) errors.push({ line: at + 1, column: 1, message });
      continue;
    }
    let line = Math.min(Number(m[1]), lines.length);
    let column = Number(m[2]);
    const message = translate(m[3]);
    // gcc señala lo que viene después; el punto y coma falta al final de lo anterior.
    if (message.includes('(;)') && !lines[line - 1].slice(0, column - 1).trim()) {
      do line--; while (line > 1 && !strip(lines[line - 1]).trim());
      line = Math.max(1, line);
      column = lines[line - 1].trimEnd().length + 1;
    }
    if (seen.has(line)) continue;
    seen.add(line);
    errors.push({ line, column, message });
  }
  return errors.slice(0, 10);
}
