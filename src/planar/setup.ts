// Setting up a real planar robot, once for each robot and browser. The motors are off until the last step.
import { animate } from '../canvas.ts';
import { $, account, ask, confetti, faces, levels, stopButton, stopReal, toast } from '../common.ts';
import { explain } from '../robot.ts';
import type { Bus } from '../usb/bus.ts';
import { Fail, Stopped } from '../usb/robot.ts';
import { INFO, JOINTS, type Angles, type Joint } from './kin.ts';
import { mat, paper, robot } from './mat.ts';
import { AHEAD, per, RealPlanar, saveSetup, toAngle, turned, type Setup } from './real.ts';
import { noSerial, openMotors, planarUsb } from './usb.ts';

faces();
levels(() => {});
account();
type Phase = 'start' | 'ahead' | 'left' | 'ends' | 'done';
const PHASES: Phase[] = ['start', 'ahead', 'left', 'ends', 'done'];
let phase: Phase = 'start', bus: Bus | null = null, ids: number[] = [], raw: Record<number, number> = {}, base: Record<number, number> = {}, zero: Record<number, number> = {}, real: RealPlanar | null = null, stop: AbortController | null = null;
let s: Setup = { id: per(() => 0), dir: per(() => 1), zero: per(() => 0), range: per(() => [0, 0]) };
stopButton(() => stop?.abort());

const problem = (text: string) => { $('problem').textContent = text; $('problem').hidden = !text; };
function go(next: Phase) {
  phase = next;
  problem('');
  for (const p of PHASES) $(`p-${p}`).hidden = p !== next;
  const at = PHASES.indexOf(next);
  document.querySelectorAll('#steps .node').forEach((n, i) => { n.classList.toggle('done', i < at); n.classList.toggle('now', i === at); });
}

// ---- the picture: what to do, then what the robot does ------------------------------------
const known = () => JOINTS.filter((j) => s.id[j]);
const TASK: Record<Joint, string> = {
  base: 'Turn the <b>base</b> to the <b>left</b> until the arm lies on the red line marked <b>135</b>. Keep the arm straight.',
  elbow: 'Now bend only the <b>elbow</b> to the <b>left</b>, by about a quarter turn.',
  wrist: 'Last one: bend only the <b>wrist</b> to the <b>left</b>, by about 45°.',
};
const SHOW: Record<Joint, Partial<Angles>> = { base: { base: 135 }, elbow: { elbow: 90 }, wrist: { wrist: 45 } };
const now = (): Angles => per((j) => (s.id[j] ? toAngle(s, j, raw[s.id[j]]) : AHEAD[j]));
const m = mat('view', () => draw());
function draw() {
  paper(m);
  if (phase === 'start' || phase === 'ahead') return robot(m, AHEAD);
  const q = now(), next = JOINTS.find((j) => !s.id[j]);
  if (phase === 'left' && next) robot(m, { ...q, ...SHOW[next] }, { ghost: true });
  robot(m, q);
}
animate(m, draw);

// ---- reading the motors all the time ----------------------------------------------------------
async function watch(mine: Bus) {
  while (bus === mine && !mine.closed) {
    for (const id of ids) { const v = await mine.peek(id, 'Present_Position').catch(() => null); if (v !== null) raw[id] = v; }
    if (phase === 'ends') ends();
    await new Promise((r) => setTimeout(r, 30));
  }
}
function lost() {
  bus = null;
  real = null;
  go('start');
  problem('The USB cable came out or the board lost power. Connect again. A finished setup is kept.');
}
async function safely(job: () => Promise<void>) {
  const all = document.querySelectorAll<HTMLButtonElement>('.act');
  all.forEach((b) => (b.disabled = true));
  try { problem(''); await job(); } catch (e) { problem(e instanceof Stopped ? 'Stopped.' : explain(e)); }
  all.forEach((b) => (b.disabled = false));
}
$('connect').onclick = async () => {
  if (!planarUsb.supported) return void noSerial();
  let port: SerialPort;
  try { port = await navigator.serial!.requestPort(); } catch { return; }
  await safely(async () => {
    $('connect').textContent = '🔎 Looking for the motors…';
    try {
      const found = await openMotors(port);
      const ok = await ask('✅ Three motors found', `<p>Motors <b>${found.ids.join(', ')}</b> answered. For the next steps they are switched off, so you can move the robot by hand. Is it lying flat on its mat?</p>`, 'Yes, switch them off', 'Cancel');
      if (!ok) { await found.bus.close(); return; }
      bus = found.bus;
      ids = found.ids;
      for (const id of ids) { await bus.write(id, 'Torque_Enable', 0); raw[id] = await bus.read(id, 'Present_Position'); }
      bus.closedBy(lost);
      watch(bus);
      go('ahead');
    } finally { $('connect').textContent = '🔌 Connect the planar robot'; }
  });
};
async function fresh() { for (const id of ids) raw[id] = await bus!.read(id, 'Present_Position'); return { ...raw }; }

// ---- step 2: straight ahead ---------------------------------------------------------------------
$('isAhead').onclick = () => safely(async () => {
  zero = base = await fresh();
  s = { id: per(() => 0), dir: per(() => 1), zero: per(() => 0), range: per(() => [0, 0]) };
  go('left');
  task();
});
// ---- step 3: which motor is which joint, and which way is left? ---------------------------------------
function task() {
  const next = JOINTS.find((j) => !s.id[j])!;
  $('task').innerHTML = TASK[next];
  $('isLeft').textContent = next === 'base' ? '✓ It is on the 135 line' : `✓ The ${next} is bent left`;
  $('found').textContent = known().map((j) => `✅ ${INFO[j].name}: motor ${s.id[j]}`).join('   ');
}
$('isLeft').onclick = () => safely(async () => {
  const j = JOINTS.find((x) => !s.id[x])!, at = await fresh();
  const moved = ids.map((id) => ({ id, by: turned(base[id], at[id]) })).sort((a, b) => Math.abs(b.by) - Math.abs(a.by));
  const [first, second] = moved, by = Math.abs(first.by), taken = known().find((k) => s.id[k] === first.id);
  if (by < 20) throw new Fail(`The ${j} has hardly moved. Turn it further, then press again.`);
  if (taken) throw new Fail(`That was mostly the ${taken}. Leave it where it is and bend only the ${j}.`);
  if (Math.abs(second.by) > by / 2) throw new Fail('Two joints moved at the same time. Straighten the other one again, so that only one has moved.');
  if (j === 'base' && (by < 30 || by > 60)) throw new Fail(`From 90 to 135 is 45°, but the motor turned ${by.toFixed(0)}°. Check that the arm lies on the 135 line. If it does, this joint has gears, and this page can’t drive it yet.`);
  s.id[j] = first.id;
  s.dir[j] = Math.sign(first.by);
  s.zero[j] = zero[first.id];
  base = at;
  if (known().length < 3) return task();
  s.range = per((k) => { const a = toAngle(s, k, at[s.id[k]]); return [Math.min(AHEAD[k], a), Math.max(AHEAD[k], a)]; });
  go('ends');
});
// ---- step 4: how far does each joint go? -------------------------------------------------------------------
const ENOUGH = 60, FULL: Record<Joint, [number, number]> = { base: [-20, 200], elbow: [-170, 170], wrist: [-170, 170] };
$('joints').innerHTML = JOINTS.map((j) => `<div class="jrow" id="r-${j}"><span>${INFO[j].emoji} ${INFO[j].name}</span><div class="track"><i class="fill"></i><i class="needle"></i></div><span class="jd"></span></div>`).join('');
function ends() {
  const q = now();
  let short = 0;
  for (const j of JOINTS) {
    const r = s.range[j], [lo, hi] = FULL[j], pct = (v: number) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100)), row = $(`r-${j}`);
    // ignore a jump to the other side: no joint of a flat robot turns past half a turn
    if (q[j] < r[0] && r[0] - q[j] < 90) r[0] = q[j];
    if (q[j] > r[1] && q[j] - r[1] < 90) r[1] = q[j];
    const ok = r[1] - r[0] >= ENOUGH;
    short += Number(!ok);
    row.classList.toggle('ok', ok);
    // left on the mat is left here
    row.querySelector<HTMLElement>('.fill')!.style.cssText = `right:${pct(r[0])}%;width:${pct(r[1]) - pct(r[0])}%`;
    row.querySelector<HTMLElement>('.needle')!.style.right = `${pct(q[j])}%`;
    row.querySelector('.jd')!.textContent = `${Math.round(r[0])}° … ${Math.round(r[1])}°`;
  }
  $<HTMLButtonElement>('save').disabled = short > 0;
  $('left').textContent = short ? 'Move each joint slowly to its left end and its right end.' : '✅ Good. Go to both ends of every joint, then save.';
}
$('save').onclick = () => safely(async () => {
  real = await RealPlanar.open(bus!, s);
  const cut = JOINTS.filter((j) => real!.limits[j][0] - s.range[j][0] > 6 || s.range[j][1] - real!.limits[j][1] > 6);
  saveSetup(s);
  go('done');
  $('cut').hidden = !cut.length;
  $('cut').textContent = cut.map((j) => `${INFO[j].name} can only be driven from ${Math.ceil(real!.limits[j][0])}° to ${Math.floor(real!.limits[j][1])}°, because of the motor’s own limits.`).join(' ');
  confetti();
});
document.querySelectorAll<HTMLElement>('.again').forEach((b) => (b.onclick = () => safely(async () => { await real?.relax(); real = null; go('ahead'); })));

// ---- try it: the first movement under power is a small one ---------------------------------------------------
$('wiggle').onclick = () => safely(async () => {
  if (!real || !(await ask('🦺 The robot is about to move', '<ul><li>✋ Take your hands off the robot.</li><li>🐢 Each joint moves 10° and back, slowly.</li><li>⏹️ Stop with the red button or <b>Esc</b>.</li></ul>', 'Move it'))) return;
  stop = new AbortController();
  $('halt').hidden = false;
  try {
    const from = await real.pose();
    for (const j of JOINTS) {
      const [lo, hi] = real.limits[j], home = Math.max(lo, Math.min(hi, from[j])), to = home + 10 <= hi ? home + 10 : home - 10;
      await real.move({ [j]: to }, 1, false, stop.signal);
      await real.move({ [j]: home }, 1, false, stop.signal);
    }
    toast('🎉 All three joints work!');
  } finally {
    stop = null;
    $('halt').hidden = true;
    await real?.relax().catch(() => undefined);
  }
});
addEventListener('beforeunload', () => stopReal());
go('start');
