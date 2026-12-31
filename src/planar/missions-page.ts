// The planar robot's missions: a Python program on the right, the mat on the left.
import { studyNeedsAccount } from '../account.ts';
import { animate } from '../canvas.ts';
import { $, account, ask, askNumber, confetti, faces, levels, news, progress, save, stopButton, toast } from '../common.ts';
import { codeEditor } from '../editor.ts';
import { keyOf, mine } from '../progress.ts';
import { Fail, Stopped } from '../robot.ts';
import { bendOf, fk, free, turn, ik, ikAny, INFO, JOINTS, LIMITS, LINKS, reach, type Angles, type Bend, type Joint, type Point } from './kin.ts';
import { label, line, mat, paper, robot, spot } from './mat.ts';
import { MISSIONS } from './missions/index.ts';
import { ScreenPlanar } from './robot.ts';
import { TOP_SPEED } from '../speed.ts';
import { tutorial } from '../tutorial.ts';
import { zone } from '../zone.ts';
import { followPlanar, planarButton, planarUsb } from './usb.ts';

studyNeedsAccount();

faces();
stopButton(() => stop());
const COLORS: Record<string, string> = { blue: '#2563eb', red: '#e11d48', green: '#0c9468', orange: '#f59e0b', purple: '#7c3aed', black: '#1f2638' };
let taught: Angles | null = null; // the last waypoint of this run
let mission = MISSIONS[0], running: AbortController | null = null;
const key = () => keyOf('planar', mission.n);

// ---- the mat -------------------------------------------------------------------------
// `arm` is the picture. With a real robot connected, programs move that one and the picture follows it.
const arm = new ScreenPlanar(), real = () => planarUsb.robot, robotNow = () => real() ?? arm;
type Stroke = { color: string; points: Point[] };
let strokes: Stroke[] = [], ink = 'up', hue = 0, dots: { p: Point; color: string; text: string }[] = [], bend: Bend = 'left', fresh = true;
const m = mat('view', () => { fresh = true; draw(); });
function draw() {
  if (!fresh) return;
  fresh = false;
  paper(m);
  for (const d of dots) spot(m, d.p, d.color, d.text ? 0.9 : dots.length > 60 ? 0.3 : 0.7);
  for (const s of strokes) line(m, s.points, s.color, 3.5);
  robot(m, arm.q);
  for (const d of dots) if (d.text) label(m, d.p, d.text, d.color);
}
animate(m, draw);
const wipe = () => { strokes = []; dots = []; fresh = true; };
$('clear').onclick = wipe;

const input = (j: Joint) => $<HTMLInputElement>(`s-${j}`);
$('sliders').innerHTML = JOINTS.map((j) => `<label>${INFO[j].emoji} ${INFO[j].name}<span id="v-${j}"></span><input type="range" id="s-${j}" min="${LIMITS[j][0]}" max="${LIMITS[j][1]}" step="1" aria-label="${INFO[j].name}"></label>`).join('');
arm.onPose = (q) => {
  const p = fk(q);
  for (const j of JOINTS) { input(j).value = String(q[j]); $(`v-${j}`).textContent = `${Math.round(q[j])}°`; zone(input(j), free(q, j)); }
  $('tip').textContent = `pen  x ${p.x.toFixed(1)}  y ${p.y.toFixed(1)} cm`;
  if (ink !== 'up') {
    let last = strokes[strokes.length - 1];
    const color = ink === 'rainbow' ? `hsl(${(hue += 2) % 360} 85% 50%)` : COLORS[ink] ?? COLORS.blue;
    if (last.color !== color) strokes.push(last = { color, points: last.points.slice(-1) });
    last.points.push(p);
  }
  if (Math.abs(q.elbow) > 1) bend = bendOf(q);
  fresh = true;
};
for (const j of JOINTS) input(j).oninput = () => { if (!arm.loose || real()) return;
  const r = turn(arm.q, j, Number(input(j).value));
  arm.set({ [j]: r.v });
  if (r.why) toast(`✋ ${INFO[j].name} stops at ${Math.round(r.v)}°: ${r.why}. Move another joint first.`);
};
m.drag((p) => {
  if (!arm.loose || real()) return;
  const q = ikAny(p, bend);
  if (q) arm.set(q);
});

// ---- the editor and the mission ----------------------------------------------------------
const editor = codeEditor($('editor'), () => run(), (code) => {
  if (code === mission.code) delete progress.code[key()];
  else progress.code[key()] = code;
  save();
  $('edited').hidden = !progress.code[key()];
});
const setCode = (code: string) => { editor.set(code); $('edited').hidden = !progress.code[key()]; };
$('reset').onclick = () => { delete progress.code[key()]; save(); setCode(mission.code); };
type Mood = '' | 'ok' | 'bad' | 'warn';
const say = (html: string, mood: Mood = '') => { $('exa').innerHTML = html; $('exa').className = `bubble ${mood}`; };

function nodes() {
  $('stars').textContent = String(mine(progress.stars, 'planar'));
  $('nodes').innerHTML = MISSIONS.map((x) => `<button class="node${x === mission ? ' on' : ''}${progress.stars[keyOf('planar', x.n)] ? ' done' : ''}" data-m="${x.n}" style="--c:${x.color}"${x === mission ? ' aria-current="true"' : ''}><span class="dot">${x.emoji}</span><span class="no">${x.n}</span><span class="lbl">${x.title}</span></button>`).join('');
  document.querySelectorAll<HTMLElement>('#nodes .node').forEach((b) => (b.onclick = () => open(Number(b.dataset.m))));
}
function open(n: number) {
  if (running) stop();
  mission = MISSIONS[n - 1] ?? MISSIONS[0];
  const x = mission;
  history.replaceState(null, '', `?m=${x.n}`);
  $('mission').style.setProperty('--c', x.color);
  $('mission').innerHTML = `<div class="kick">MISSION ${x.n} · ${x.short.toUpperCase()}</div><h2><span class="em">${x.emoji}</span>${x.title}</h2>
    ${x.text.map((t, i) => `<div class="lv l${i + 1}"><p>${t}</p></div>`).join('')}<div class="try">${x.hint}</div>
    <div class="nav">${x.n > 1 ? '<button class="btn soft" id="prev">← Previous</button>' : ''}${x.n < MISSIONS.length ? '<button class="btn soft" id="next">Next →</button>' : ''}<a href="planar.html#${x.stage}">📘 Read about this in the guide</a></div>`;
  tutorial(key(), x.title, !!progress.stars[key()]);
  document.getElementById('prev')?.addEventListener('click', () => open(x.n - 1));
  document.getElementById('next')?.addEventListener('click', () => open(x.n + 1));
  $('fileName').textContent = x.file;
  setCode(progress.code[key()] ?? x.code);
  $('out').textContent = '';
  say('Read the program first. What do you think will happen? Then press <b>▶ Run</b>.');
  wipe();
  controls();
  nodes();
}

// ---- running a program -----------------------------------------------------------------------
let python3: Worker, ready = false;
const status = (kind: '' | 'ok' | 'warn' | 'bad', text: string) => { $('status').className = `pill status ${kind}`; $('statusText').textContent = text; };
function controls() {
  $<HTMLButtonElement>('run').disabled = !ready || !!running;
  $<HTMLButtonElement>('stop').disabled = !running;
  for (const j of JOINTS) input(j).disabled = !arm.loose || !!real();
  const mine = real();
  $('where').textContent = mine ? '🔌 Your real robot' : '🖥️ On-screen robot';
  $('loosen').hidden = !mine || !!running || mine.loose;
  $('halt').hidden = !(mine && running);
  m.cv.style.cursor = arm.loose && !mine ? 'grab' : 'default';
  $('handsNote').textContent = mine ? (running && !arm.loose ? 'The program is moving your robot. The picture follows.' : mine.loose ? 'Your robot is loose. Move it by hand and the picture follows.' : 'The picture follows your robot. Its motors are holding.') : arm.loose ? 'Drag the pen on the mat, or move the sliders.' : 'The program is moving the robot.';
}
function boot() {
  ready = false;
  status('warn', 'Loading Python…');
  python3 = new Worker(new URL('../py/worker.ts', import.meta.url), { type: 'module', name: 'planar' });
  python3.onerror = () => status('bad', 'Python did not load');
  python3.onmessage = (e) => {
    const msg = e.data;
    if (msg.type === 'ready') { ready = true; status('ok', 'Ready'); controls(); }
    else if (msg.type === 'broken') { console.error(msg.text); status('bad', 'Python did not load. Reload the page'); }
    else if (msg.type === 'out' || msg.type === 'err') print(msg.text);
    else if (msg.type === 'done') finished(msg.error);
    else if (msg.type === 'call') answer(msg);
  };
}
function print(text: string) {
  const out = $('out');
  out.append(`${text}\n`);
  while (out.childNodes.length > 600) out.firstChild!.remove();
  out.scrollTop = out.scrollHeight;
}
let agreed = false; // to the real robot moving, once per visit
async function run() {
  if (!ready || running) return;
  if (real() && !agreed) {
    agreed = await ask('🦺 The real robot is about to move', '<ul><li>🧹 Is the mat clear?</li><li>✋ Take your fingers off the robot. Its joints close like scissors.</li><li>⏹️ Stop with the red button or <b>Esc</b>.</li><li>🧑‍🏫 Is a teacher or another adult with you?</li></ul>', 'Run it');
    if (!agreed || running) return;
  }
  $('out').textContent = '';
  editor.mark(0);
  wipe();
  banner('');
  ink = 'up';
  arm.loose = false;
  taught = null;
  running = new AbortController();
  status('warn', 'Running');
  say('Watch the robot! 👀');
  controls();
  python3.postMessage({ type: 'run', code: editor.code() });
}
function stop() {
  if (!running) return;
  const now = running;
  now.abort();
  real()?.hold().catch(() => undefined);
  // The program ends at its next request. One that never asks for anything is ended here.
  setTimeout(() => {
    if (running !== now) return;
    python3.terminate();
    finished([0, 'Stopped']);
    boot();
    controls();
  }, 1200);
}
function finished(error: [number, string] | null) {
  if (!running) return;
  const stopped = running.signal.aborted;
  running = null;
  banner('');
  ink = 'up';
  arm.loose = true;
  status('ok', 'Ready');
  controls();
  if (stopped) {
    print('■ stopped');
    say('Stopped.', 'warn');
  } else if (error) {
    const [at, text] = error;
    print(`${at ? `Line ${at}: ` : ''}${text}`);
    say('', 'bad');
    const where = document.createElement('b');
    where.className = 'err';
    where.textContent = at ? `Line ${at}. ` : '';
    $('exa').append(where, text);
    if (at) editor.mark(at);
  } else {
    const first = !progress.stars[key()];
    if (first) { progress.stars[key()] = Date.now(); save(); nodes(); confetti(); }
    say(`${first ? '⭐ Mission complete! ' : 'Done! '}Now try the challenge above.`, 'ok');
  }
}
$('run').onclick = () => { run(); };
$('loosen').onclick = () => real()?.relax().then(controls, (e) => toast(`⚠️ ${e.message}`, 6000));
$('stop').onclick = stop;
boot();

function banner(big: string, small = '') {
  const b = $('viewBanner');
  b.hidden = !big;
  b.querySelector('.b')!.textContent = big;
  b.querySelector('.s')!.textContent = small;
}

// ---- what a program can ask for -------------------------------------------------------------------
/** Shows a button on the mat and waits for it. */
function pressed(text: string, signal: AbortSignal) {
  return new Promise<void>((done, stopped) => {
    const b = $('teachSave');
    b.textContent = `📍 ${text}`;
    $('teach').hidden = false;
    b.focus({ preventScroll: true });
    const over = () => { $('teach').hidden = true; b.onclick = null; signal.removeEventListener('abort', end); };
    const end = () => { over(); stopped(new Stopped()); };
    b.onclick = () => { over(); done(); };
    signal.addEventListener('abort', end);
  });
}
const color = (name: string) => COLORS[name] ?? COLORS.blue;
const asks: Record<string, (...a: any[]) => unknown> = {
  links: () => [...LINKS],
  top_speed: () => (real() ? TOP_SPEED : null),
  number: async (text: string, low: number, high: number) => {
    const n = await askNumber(text, low, high, running!.signal);
    if (n === null) throw new Fail('No number was chosen, so the program ended.');
    return n;
  },
  move: (q: Partial<Angles>, seconds: number, even: boolean) => robotNow().move(q, Math.max(0, seconds), !even, running!.signal),
  step: (q: Partial<Angles>) => robotNow().step(q),
  read: () => real()?.pose() ?? { ...arm.q },
  async relax() { await real()?.relax(); arm.loose = true; controls(); },
  async hold() { await real()?.hold(); arm.loose = false; controls(); },
  async teach(text: string) {
    if (!arm.loose || (real() && !real()!.loose)) { await real()?.relax(); arm.loose = true; controls(); }
    $('teachHow').textContent = real() ? '✋ Move your robot by hand, then press' : '✋ Drag the pen, then press';
    await pressed(text, running!.signal);
    if (real()) arm.set(await real()!.pose());
    if (taught && JOINTS.every((j) => Math.abs(taught![j] - arm.q[j]) < 1)) { toast('✋ That is the same place as the last one. Move the robot first.'); return false; }
    return (taught = { ...arm.q });
  },
  ik(x: number, y: number, side: Bend | '') {
    const limits = real()?.limits, fits = (a: Angles | null) => (a && (!limits || JOINTS.every((j) => a[j] >= limits[j][0] - 1 && a[j] <= limits[j][1] + 1)) ? a : null);
    const first = side || bend, q = fits(ik({ x, y }, first)) ?? (side ? null : fits(ik({ x, y }, first === 'left' ? 'right' : 'left'))) ?? ikAny({ x, y }, first);
    if (!q) throw new Fail(`The pen can’t reach x = ${x.toFixed(1)}, y = ${y.toFixed(1)}. ${Math.hypot(x, y) > reach() ? `The arm is ${reach()} cm long, and that is ${Math.hypot(x, y).toFixed(1)} cm away.` : 'It is too close to the base, or behind the joint limits.'}`);
    if (side && Math.abs(q.elbow) > 1 && bendOf(q) !== side) throw new Fail(`The pen can’t reach x = ${x.toFixed(1)}, y = ${y.toFixed(1)} with the elbow bent ${side}.`);
    return q;
  },
  fk(q: Angles) { const p = fk({ ...arm.q, ...q }); return [p.x, p.y]; },
  pen(mode: string) {
    ink = mode;
    if (mode !== 'up') strokes.push({ color: mode === 'rainbow' ? 'hsl(0 85% 50%)' : color(mode), points: [fk(arm.q)] });
  },
  dot(x: number, y: number, c: string, text: string) { dots.push({ p: { x, y }, color: color(c), text }); if (dots.length > 5000) dots.shift(); fresh = true; },
  clear: wipe,
  banner,
  input: (text: string) => prompt(text) ?? '',
};
async function answer({ id, name, args }: { id: number; name: string; args: unknown[] }) {
  const now = running, reply = (ok: boolean, value: unknown) => python3.postMessage({ type: 'reply', id, ok, value });
  if (!now || now.signal.aborted) return reply(false, 'Stopped');
  try {
    const value = await asks[name](...args);
    reply(!now.signal.aborted, now.signal.aborted ? 'Stopped' : value ?? null);
  } catch (e) {
    reply(false, e instanceof Stopped ? 'Stopped' : e instanceof Error ? e.message : String(e));
  }
}

levels(() => {});
news.addEventListener('progress', () => {
  nodes();
  const code = progress.code[key()] ?? mission.code;
  if (!running && editor.code() !== code) { setCode(code); toast('Your saved program is here.'); }
});
account();
planarButton();
planarUsb.addEventListener('change', () => {
  if (planarUsb.link.state === 'connecting') return;
  if (running) stop();
  controls();
});
followPlanar((q) => arm.set(q));
arm.set({});
open(Number(new URLSearchParams(location.search).get('m')) || 1);
