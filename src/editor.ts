// The Python editor on the mission pages.
import { python } from '@codemirror/lang-python';
import { StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, keymap, type DecorationSet } from '@codemirror/view';
import { basicSetup } from 'codemirror';

const markLine = StateEffect.define<number>();
const badLine = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(d, tr) {
    if (tr.docChanged) d = Decoration.none;
    for (const e of tr.effects) if (e.is(markLine)) d = e.value > 0 && e.value <= tr.state.doc.lines ? Decoration.set([Decoration.line({ class: 'cm-bad-line' }).range(tr.state.doc.line(e.value).from)]) : Decoration.none;
    return d;
  },
  provide: (f) => EditorView.decorations.from(f),
});

/** `edited` is called when the student changes the program, not when the page does. */
export function codeEditor(parent: HTMLElement, run: () => void, edited: (code: string) => void) {
  let loading = false;
  const view = new EditorView({
    parent,
    extensions: [
      keymap.of([{ key: 'Mod-Enter', run: () => (run(), true) }]),
      basicSetup, python(), badLine,
      EditorView.contentAttributes.of({ 'aria-label': 'Python program' }),
      EditorView.updateListener.of((u) => { if (u.docChanged && !loading) edited(u.state.doc.toString()); }),
    ],
  });
  return {
    code: () => view.state.doc.toString(),
    set(code: string) {
      loading = true;
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: code } });
      loading = false;
    },
    /** Colours the line with the mistake and scrolls to it. 0 removes the colour. */
    mark(line: number) {
      const { doc } = view.state;
      view.dispatch({ effects: line ? [markLine.of(line), EditorView.scrollIntoView(doc.line(Math.min(line, doc.lines)).from, { y: 'center' })] : markLine.of(0) });
    },
  };
}
