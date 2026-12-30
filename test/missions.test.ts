// Runs every mission's Python with the lowest and highest value of every
// control, on a simulated arm and a clock that jumps ahead.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { loadPyodide } from 'pyodide';
import { HOME, MOTORS, MOTOR_INFO, type Motor, type Pose } from '../src/arm.ts';
import { beside, Cube } from '../src/cube.ts';
import { fk, ik } from '../src/kin.ts';
import { getParam, PARAMS, setParam } from '../src/missions/params.ts';
import { empty, fromStudent } from '../src/progress.ts';
import { guard, ScreenArm } from '../src/robot.ts';

const dir = new URL('../src/missions/', import.meta.url);
const source = Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith('.py')).map((f) => [f.split('_')[0], readFileSync(new URL(f, dir), 'utf8')]));
const key = (q: Partial<Pose>) => Object.fromEntries((Object.keys(q) as Motor[]).map((m) => [MOTOR_INFO[m].key, q[m]]));
const unkey = (a: Record<string, number>) => Object.fromEntries(MOTORS.filter((m) => a[MOTOR_INFO[m].key] !== undefined).map((m) => [m, a[MOTOR_INFO[m].key]])) as Partial<Pose>;
let person: ((t: number, demo: number) => Pose) | null = null, recordedFrom: number | null = null, shown = 0, slow = 0;
let mission = '', ridden = true, clock = 0, arm = new ScreenArm(), cube = new Cube(), tilt = 40, teach = 0, fastest = 0, out: string[] = [];
let run: (code: string) => Promise<[number, string] | null>;

const asks: Record<string, (...a: any[]) => unknown> = {
  move(a, s) { const to = unkey(a); guard(arm, arm.q, to); clock += Math.max(0.05, s); arm.q = { ...arm.q, ...to }; cube.arm(arm.q); },
  step(a) {
    const to = unkey(a); guard(arm, arm.q, to, true);
    for (const m of MOTORS) if (to[m] !== undefined) fastest = Math.max(fastest, Math.abs(to[m]! - arm.q[m]));
    arm.q = { ...arm.q, ...to }; cube.arm(arm.q);
  },
  track(a) { asks.step(a); return true; },
  read: () => key(arm.q),
  has_leader: () => mission === 'i11',
  leader_rides: () => ridden,
  /** The recording starts and ends with this sign: a scripted leader keeps time with it. */
  banner(big: string) { const on = big.startsWith('●'); if (on && recordedFrom === null) { recordedFrom = clock; shown++; } if (!on) recordedFrom = null; },
  leader: () => person ? key(person(recordedFrom === null ? 0 : clock - recordedFrom, shown)) : key({ ...HOME, shoulder_pan: 30 * Math.sin(clock), shoulder_lift: -20 }),
  teach() { const a = 0.9 * teach++, q = ik({ x: 22 * Math.cos(a % 1.2 - 0.6), y: 22 * Math.sin(a % 1.2 - 0.6), z: 6 + (teach * 5) % 14 })!.q; arm.q = { ...arm.q, ...q }; return key(arm.q); },
  ik(x, y, z, t) { const r = ik({ x, y, z }, t ?? tilt); if (!r) throw new Error(`out of reach ${x} ${y} ${z}`); tilt = r.tilt; return key(r.q); },
  fk: (a) => Object.values(fk({ ...HOME, ...unkey(a) })),
  cube: (x, y) => cube.put(x, y),
  target: (x, y) => cube.aim(x, y),
  cube_home: () => cube.good && !cube.held,
  photo() {
    const c = [(20 - cube.at.y) * 2, (35 - cube.at.x) * 2], raw: number[] = [];
    for (let r = 0; r < 60; r++) for (let k = 0; k < 80; k++) raw.push(...(Math.abs(k + 0.5 - c[0]) < 2.5 && Math.abs(r + 0.5 - c[1]) < 2.5 ? [20, 60, 215 + 20] : [220, 225, 230]));
    return raw;
  },
};
before(async () => {
  const py = await loadPyodide({ stdout: (t: string) => { out.push(t); } });
  py.registerJsModule('bridge', {
    to_js: (v: any) => v.toJs({ dict_converter: Object.fromEntries }),
    sleep: async (s: number) => { clock += Math.max(s, 0.001) + slow; },
    call: async (name: string, args: any[]) => { try { return py.toPy([true, asks[name]?.(...args) ?? null]); } catch (e) { return py.toPy([false, (e as Error).message]); } },
  });
  py.registerJsModule('testclock', { now: () => clock });
  py.FS.writeFile('/home/pyodide/so101.py', readFileSync(new URL('../src/py/so101.py', import.meta.url), 'utf8'));
  py.runPython('import time, testclock\ntime.perf_counter = testclock.now');
  const so101 = py.pyimport('so101');
  run = async (code) => { const r = await so101.run(code); return r?.toJs?.() ?? null; };
});
async function play(k: string, set: Record<string, string | number>) {
  let code = source[k];
  for (const [v, x] of Object.entries(set)) code = setParam(code, v, x);
  mission = k; arm = new ScreenArm(); cube = new Cube(); tilt = 40; teach = 0; fastest = 0; out = [];
  return { error: await run(code), code };
}

test('every control finds its variable, and setting it changes only that line', () => {
  assert.deepEqual(Object.keys(PARAMS).sort(), Object.keys(source).sort());
  for (const [k, list] of Object.entries(PARAMS)) for (const p of list) {
    const now = getParam(source[k], p.v);
    assert.ok(now !== null, `${k} ${p.v}`);
    if ('options' in p) assert.ok(p.options.some(([, v]) => String(v) === now), `${k} ${p.v} ${now}`);
    else assert.ok(+now >= p.min && +now <= p.max, `${k} ${p.v} ${now}`);
    const value = 'options' in p ? p.options[1][1] : p.max, changed = setParam(source[k], p.v, value);
    assert.equal(getParam(changed, p.v), String(value));
    assert.equal(changed.split('\n').filter((l, i) => l !== source[k].split('\n')[i]).length <= 1, true);
  }
});
for (const k of Object.keys(PARAMS)) test(`mission ${k} works at the ends of all its controls`, async () => {
  const sets: Record<string, string | number>[] = [{}];
  for (const p of PARAMS[k]) for (const v of 'options' in p ? p.options.map((o) => o[1]) : [p.min, p.max]) sets.push({ [p.v]: v });
  if (k === 'b1') for (const j of ['shoulder', 'elbow', 'wrist', 'twist', 'gripper']) sets.push({ JOINT: j, ANGLE: 45 });
  if (k === 'b2') for (const s of ['star', 'circle', 'square', 'triangle', 'infinity']) sets.push({ SHAPE: s, SIZE: 7 });
  if (k === 'b4') for (const path of ['line', 'curve', 'wave']) for (const COUNT of [2, 5, 8]) for (const POINTS of ['ready', 'mine']) sets.push({ PATH: path, COUNT, POINTS });
  if (k === 'b5') for (const CUBE_X of [14, 19, 24]) for (const CUBE_Y of [0, 5, 14]) sets.push({ CUBE_X, CUBE_Y });
  if (k === 'i4') for (const a of [[14, 14], [24, -14], [24, 14], [14, -14], [24, 0]]) for (const b of [[24, 8], [14, -4], [18, 4]]) sets.push({ OBJECT_X: a[0], OBJECT_Y: a[1], TARGET_X: b[0], TARGET_Y: b[1] });
  if (k === 'i5') sets.push({ SPEED: 20, ACCEL: 60 }, { SPEED: 2, ACCEL: 2 });
  if (k === 'i7') sets.push({ MODE: 'closed', GAIN: 40 }, { MODE: 'open', WEAK: 60, BUMP: 40 });
  if (k === 'i11') sets.push({ DEMOS: 1, SECONDS: 3 });
  for (const set of sets) {
    const { error } = await play(k, set), about = `${k} ${JSON.stringify(set)}: ${error}\n${out.slice(-4).join('\n')}`;
    // some angles and places are impossible on purpose, and the program says why
    if (error && /^i[23]$/.test(k)) assert.match(error[1], /table|reached/, about);
    else assert.equal(error, null, about);
    if (/^(b5|i4)$/.test(k)) assert.ok(cube.good, `the cube is on the target: ${about}`);
    if (/^i[23]$/.test(k) && !error) assert.match(out.join('\n'), /: 0\.0\d cm from|tip is 0\.0\d cm/, about);
    if (k === 'i10') { const off = Number(/was (\d+\.\d) cm off/.exec(out.join('\n'))?.[1]); assert.ok(off < 0.8, about); }
    if (k === 'i5') assert.ok(fastest < 3, `${about} fastest step ${fastest}`);
  }
});
/** A person who brings the cube to the target with the leader, a little different every time. */
const carry = (t: number, demo: number): Pose => {
  const wobble = Math.sin(demo * 7.3), a = beside(20, 7), b = beside(18, -9);
  const at = (p: { x: number; y: number }, z: number, gripper: number): Pose => ({ ...HOME, ...ik({ x: p.x + 0.25 * wobble, y: p.y, z }, 90)!.q, wrist_roll: 0, gripper });
  const way: [number, Pose][] = [[0, at({ x: 18, y: 0 }, 12, 80)], [2.5, at(a, 9, 70)], [4, at(a, 1.5, 70)], [5, at(a, 1.5, 10)], [6.5, at(a, 10, 10)], [9, at(b, 10, 10)], [10.5, at(b, 1.7, 10)], [11.5, at(b, 1.7, 70)], [13, at(b, 10, 70)]];
  const now = Math.max(0, t - 0.4 - 0.3 * wobble), i = way.findIndex(([when]) => when > now);
  if (i < 0) return way.at(-1)![1];
  const [[t0, p], [t1, q]] = [way[i - 1], way[i]], k = (now - t0) / (t1 - t0);
  return Object.fromEntries(MOTORS.map((m) => [m, p[m] + (q[m] - p[m]) * k])) as Pose;
};
test('after ten demonstrations with the leader, the follower brings the cube to the target alone', async () => {
  person = carry;
  for (const [real, delay] of [[false, 0], [true, 0], [true, 0.08]] as const) { // a real leader is brought back by hand; slow: about 8 readings a second
    shown = 0; ridden = !real; slow = delay;
    const { error } = await play('i11', {});
    assert.equal(error, null);
    assert.equal(shown, 10);
    assert.match(out.join('\n'), /remembers \d{3,4} moments[^]*learned the whole job/);
  }
  person = null; ridden = true; slow = 0;
});
test('a program saved before the leader was used still runs', async () => {
  const { code } = await play('i11', { DEMOS: 1, SECONDS: 3 });
  const old = code.replace(/# 1\. DATA[^]*?# what you saw/, 'demos = []\nfor n in range(DEMOS):\n    demos.append(arm.record(SECONDS, "Again"))\n# what you saw');
  assert.ok(!old.includes('leader.back'));
  mission = 'i11'; arm = new ScreenArm();
  assert.equal(await run(old), null);
});
test('open loop misses the goal, closed loop reaches it', async () => {
  await play('i7', { MODE: 'open' });
  assert.match(out.join('\n'), /never knew/);
  await play('i7', { MODE: 'closed' });
  assert.match(out.join('\n'), /kept looking/);
});
test('a student of the first site starts with their planar progress, and this site keeps its own', () => {
  const old = { name: 'Ada', level: 1, badges: { 1: 5, p1: 7 }, stars: { 3: 1, p2: 9 }, code: { 1: 'x', p1: 'y' } };
  assert.deepEqual(fromStudent(old), { ...empty(), name: 'Ada', level: 1, badges: { p1: 7 }, stars: { p2: 9 }, code: { p1: 'y' } });
  const p = { ...empty(), badges: { b1: 3 } };
  assert.deepEqual(fromStudent({ ...old, code: { ...old.code, levels: JSON.stringify(p) } }), { ...p, name: 'Ada' });
  // the certificate name can be edited on the first site: here the registered name stays
  assert.equal(fromStudent({ ...old, code: { levels: JSON.stringify({ ...p, name: 'Ada Lovelace' }) } }).name, 'Ada Lovelace');
});
