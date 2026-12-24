// Python for the missions (Pyodide), in its own thread: a program that never
// ends can't freeze the page, and Stop can always end it.
import planar from './planar.py?raw';
import source from './so101.py?raw';

type Reply = { id: number; ok: boolean; value: unknown };
const waiting = new Map<number, (r: Reply) => void>();
let next = 1;

const ready = (async () => {
  const home = new URL(`${import.meta.env.BASE_URL}pyodide/`, import.meta.env.DEV ? self.location.origin : new URL('../', self.location.href)).href;
  const { loadPyodide } = await import(/* @vite-ignore */ `${home}pyodide.mjs`);
  const py = await loadPyodide({ indexURL: home });
  const print = (kind: 'out' | 'err') => ({ batched: (text: string) => self.postMessage({ type: kind, text }) });
  py.setStdout(print('out'));
  py.setStderr(print('err'));
  py.registerJsModule('bridge', {
    to_js: (v: { toJs(o: object): unknown }) => v.toJs({ dict_converter: Object.fromEntries }),
    sleep: (s: number) => new Promise((r) => setTimeout(r, s * 1000)),
    call: (name: string, args: unknown[]) => new Promise((done) => {
      const id = next++;
      waiting.set(id, (r) => done(py.toPy([r.ok, r.value])));
      self.postMessage({ type: 'call', id, name, args });
    }),
  });
  py.FS.writeFile('/home/pyodide/so101.py', source);
  py.FS.writeFile('/home/pyodide/planar.py', planar);
  // The page names the worker after its robot.
  return py.pyimport(self.name === 'planar' ? 'planar' : 'so101') as { run(code: string): Promise<{ toJs(): [number, string] } | undefined> };
})();
ready.then(() => self.postMessage({ type: 'ready' }), (e) => self.postMessage({ type: 'broken', text: String(e) }));

self.onmessage = async (e: MessageEvent<{ type: 'run'; code: string } | ({ type: 'reply' } & Reply)>) => {
  const msg = e.data;
  if (msg.type === 'reply') {
    waiting.get(msg.id)?.(msg);
    waiting.delete(msg.id);
    return;
  }
  const so101 = await ready;
  const error = await so101.run(msg.code);
  self.postMessage({ type: 'done', error: error?.toJs() ?? null });
};
