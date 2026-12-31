// Runs the planar robot's eight programs on a simulated robot that refuses the same moves as the real page.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { loadPyodide } from 'pyodide';
import { blocked, fk, ik, ikAny, JOINTS, LINKS, START, type Angles } from '../src/planar/kin.ts';

const dir = new URL('../src/planar/missions/', import.meta.url), files = readdirSync(dir).filter((f) => f.endsWith('.py'));
let q: Angles = { ...START }, saved = 0, out: string[] = [];
let run: (code: string) => Promise<[number, string] | null>;
const go = (to: Partial<Angles>) => { const no = blocked(q, to); if (no) throw new Error(no); q = { ...q, ...to }; };
const asks: Record<string, (...a: any[]) => unknown> = {
  links: () => [...LINKS],
  number: () => 3,
  move: go, step: go,
  read: () => ({ ...q }),
  teach() { q = ikAny({ x: [-14, 0, 15][saved++ % 3], y: 20 }, 'left')!; return { ...q }; },
  fk(a: Partial<Angles>) { const p = fk({ ...q, ...a }); return [p.x, p.y]; },
  ik(x: number, y: number, side: 'left' | 'right' | '') { const r = side ? ik({ x, y }, side) : ikAny({ x, y }, 'left'); if (!r) throw new Error(`out of reach ${x} ${y}`); return Object.fromEntries(JOINTS.map((j) => [j, r[j]])); },
};
before(async () => {
  const py = await loadPyodide({ stdout: (t: string) => { out.push(t); } });
  let clock = 0;
  py.registerJsModule('bridge', {
    to_js: (v: any) => v.toJs({ dict_converter: Object.fromEntries }),
    sleep: async (s: number) => { clock += Math.max(s, 0.001); },
    call: async (name: string, args: any[]) => { try { return py.toPy([true, asks[name]?.(...args) ?? null]); } catch (e) { return py.toPy([false, (e as Error).message]); } },
  });
  py.registerJsModule('testclock', { now: () => clock });
  for (const f of ['so101', 'planar']) py.FS.writeFile(`/home/pyodide/${f}.py`, readFileSync(new URL(`../src/py/${f}.py`, import.meta.url), 'utf8'));
  py.runPython('import time, testclock\ntime.perf_counter = testclock.now');
  const planar = py.pyimport('planar');
  run = async (code) => { const r = await planar.run(code); return r?.toJs?.() ?? null; };
});
for (const f of files) test(`planar mission ${f} finishes`, async () => {
  // mission 4 uses random poses, so once is not enough
  for (let n = 0; n < (f.startsWith('04') ? 25 : 1); n++) {
    q = { ...START }; saved = 0; out = [];
    assert.equal(await run(readFileSync(new URL(f, dir), 'utf8')), null, `${f}, run ${n + 1}: ${out.join('\n')}`);
  }
});
