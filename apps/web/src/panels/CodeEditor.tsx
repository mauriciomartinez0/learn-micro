import { useEffect, useRef } from 'react';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { cpp } from '@codemirror/lang-cpp';
import { python } from '@codemirror/lang-python';
import { bracketMatching, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting, syntaxTree } from '@codemirror/language';
import { setDiagnostics } from '@codemirror/lint';
import { EditorState } from '@codemirror/state';
import { Decoration, EditorView, highlightActiveLine, keymap, lineNumbers, MatchDecorator, ViewPlugin, type DecorationSet, type ViewUpdate } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import type { CodeError } from '../lib/compile';

const colors = HighlightStyle.define([
  { tag: t.comment, class: 't-comment' },
  { tag: [t.string, t.character, t.special(t.string)], class: 't-string' },
  { tag: [t.keyword, t.typeName, t.processingInstruction], class: 't-keyword' },
  { tag: [t.number, t.bool], class: 't-number' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], class: 't-function' },
]);
// HIGH, Pin.OUT y compañía no son especiales para el lenguaje, pero sí para quien aprende.
const constant = Decoration.mark({ class: 'cm-const' });
const highlight = (names: RegExp) => {
  const matcher = new MatchDecorator({
    regexp: names,
    decorate: (add, from, to, _m, view) => { if (!/String|Comment/.test(syntaxTree(view.state).resolveInner(from, 1).name)) add(from, to, constant); },
  });
  return ViewPlugin.fromClass(class {
    decorations: DecorationSet;
    constructor(view: EditorView) { this.decorations = matcher.createDeco(view); }
    update(u: ViewUpdate) { this.decorations = matcher.updateDeco(u, this.decorations); }
  }, { decorations: (p) => p.decorations });
};
const arduino = () => [cpp(), highlight(/\b(?:HIGH|LOW|OUTPUT|INPUT|INPUT_PULLUP|INPUT_PULLDOWN|LED_BUILTIN)\b/g), indentUnit.of('  '), EditorState.tabSize.of(2)];
const micropython = () => [python(), highlight(/\b(?:OUT|IN|PULL_UP|PULL_DOWN)\b/g), indentUnit.of('    '), EditorState.tabSize.of(4)];

export type EditorProps = {
  file: string; code: string; onChange: (code: string) => void;
  errors: CodeError[]; goTo: { line: number; column: number } | null;
};

export default function CodeEditor({ file, code, onChange, errors, goTo }: EditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const change = useRef(onChange);
  change.current = onChange;

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: code,
        extensions: [
          lineNumbers(), history(), highlightActiveLine(), bracketMatching(), indentOnInput(),
          file.endsWith('.py') ? micropython() : arduino(), syntaxHighlighting(colors),
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.contentAttributes.of({ 'aria-label': `Código de ${file}. Tab añade sangría; para salir, pulsa Escape y luego Tab.` }),
          EditorView.updateListener.of((u) => { if (u.docChanged) change.current(u.state.doc.toString()); }),
        ],
      }),
    });
    view.current = v;
    return () => { v.destroy(); view.current = null; };
  }, [file]);

  // Restaurar o importar cambia el texto desde fuera. Pasa por el historial, así que Ctrl+Z lo recupera.
  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== code) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: code } });
  }, [code]);
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    v.dispatch(setDiagnostics(v.state, errors.map((e) => {
      const line = v.state.doc.line(Math.min(Math.max(1, e.line), v.state.doc.lines));
      const start = line.from + (/^\s*/.exec(line.text)?.[0].length ?? 0);
      return { from: Math.min(start, line.to), to: line.to, severity: 'error' as const, message: e.message };
    })));
  }, [errors]);
  useEffect(() => {
    const v = view.current;
    if (!v || !goTo) return;
    const line = v.state.doc.line(Math.min(Math.max(1, goTo.line), v.state.doc.lines));
    v.dispatch({ selection: { anchor: Math.min(line.to, line.from + Math.max(0, goTo.column - 1)) }, scrollIntoView: true });
    v.focus();
  }, [goTo]);
  return <div className="cm-host" ref={host} />;
}
