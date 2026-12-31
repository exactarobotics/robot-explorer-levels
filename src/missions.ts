// The missions page: a Python program on the right, the robot on the left.
// Layout adapted from WebRobot's classroom (MIT, Copyright (c) 2026 ailab-kr contributors).
import { studyNeedsAccount } from './account.ts';
import { HOME, MOTORS, jointName, MOTOR_INFO, unit, type Motor, type Pose } from './arm.ts';
import { $, account, bar, ask, askNumber, confetti, connectArm, endSlide, faces, news, notConnected, progress, readyToMove, relaxReal, save, slideGoal, slideTo, still, stopButton, toast, usbButton } from './common.ts';
import { codeEditor } from './editor.ts';
import { chain, fk, ik } from './kin.ts';
import { Cube, HINTS } from './cube.ts';
import { feeds } from './feeds.ts';
import { jog } from './jog.ts';
import { BASIC, MIDDLE, MISSIONS } from './missions/index.ts';
import { getParam, setParam } from './missions/params.ts';
import { count, nextStep, stageDone, stageLink, stagePart } from './path.ts';
import { mine } from './progress.ts';
import { DEEPER, depthChosen, extraDepth, Fail, floorOf, follow, guard, leaderUsb, resume, setExtraDepth, setUsualDepth, TELEOP_DEEPER, ScreenArm, Stopped, usb, type Robot } from './robot.ts';
import { COLOR, equation, FIVE } from './equation.ts';
import { free as reach, stopped, turn } from './safe.ts';
import { tutorial } from './tutorial.ts';
import { arm3d } from './scene/scene.ts';
import { zone } from './zone.ts';
import { TOP_SPEED } from './speed.ts';
import type { BallState, View } from './scene/worker.ts';

studyNeedsAccount();

faces();
usbButton();
stopButton(() => stop());

let mission = MISSIONS[0];
let running: { abort: AbortController; tilt: number; taught?: Pose } | null = null;

// ---- the robot ------------------------------------------------------------------
const screen = new ScreenArm();
const robot = (): Robot => usb.arm ?? screen;
const scene = arm3d($('view'), { table: true });
const cube = new Cube((m) => scene.send(m)), showFeeds = feeds($('viewWrap'), scene, true);
/** Which missions use what. */
const hasLeader = () => ['b6', 'i9', 'i11'].includes(mission.key), hasCameras = () => mission.key === 'i9' || mission.key === 'i11', camerasBelow = () => mission.key === 'i11', hasCube = () => ['b5', 'i4', 'i9', 'i10', 'i11'].includes(mission.key), hasTarget = () => hasCube() && mission.key !== 'i10', mustDeliver = () => hasTarget() && mission.key !== 'i11';
/** Where the mission's own numbers put the cube and the target. */
function cubeBack() {
  const value = (v: string, or: number) => { const n = Number(getParam(editor.code(), v) ?? NaN); return Number.isFinite(n) ? n : or; };
  scene.send({ type: 'show', cube: hasCube(), pad: hasTarget(), blue: mission.key === 'i10' });
  cube.put(value(mission.key === 'i4' ? 'OBJECT_X' : 'CUBE_X', 20), value(mission.key === 'i4' ? 'OBJECT_Y' : 'CUBE_Y', 0));
  cube.aim(value('TARGET_X', 18), value('TARGET_Y', -9));
}

let pose: Pose = { ...HOME }, poseAt = 0;
const input = (m: Motor) => $<HTMLInputElement>(`s-${m}`);
$('sliders').innerHTML = MOTORS.map((m) => {
  const { name, emoji, range } = MOTOR_INFO[m];
  return `<label><i class="jname" data-m="${m}" data-emoji="${emoji} ">${emoji} ${name}</i><span id="v-${m}"></span><input type="range" id="s-${m}" min="${range[0]}" max="${range[1]}" aria-label="${name}"></label>`;
}).join('');

function sliders(q: Pose) {
  for (const m of MOTORS) {
    // on a real arm a slider stays where it was put, and the number beside it shows where the joint is
    const goal = usb.arm && !teleop() ? slideGoal(m) ?? q[m] : null;
    if (goal !== null) input(m).value = String(goal);
    else if (document.activeElement !== input(m) || input(m).disabled) input(m).value = String(q[m]);
    $(`v-${m}`).textContent = `${Math.round(q[m])}${unit(m)}`;
    zone(input(m), usb.arm && !teleop() ? reach(q, m, floorOf(usb.arm), true) : reach(q, m));
  }
}
/** Steering by hand: what to do next with the cube. */
function cubeHint() {
  const box = $('cubeHint'), alone = camerasBelow() && !!running && performance.now() - leader.asked > 600, text = alone ? '👀 Now the arm moves by itself.' : running || cube.good ? HINTS[cube.hint] : '▶ Press <b>Run</b>, then steer the arm with the buttons.';
  box.hidden = !(teleop() && hasCube()) || !!usb.arm; // a real cube is not where the one on the screen is
  if (!box.hidden && box.dataset.now !== text) { box.innerHTML = box.dataset.now = text; box.classList.toggle('ok', !alone && (!!running || cube.good) && ['close', 'carry', 'drop', 'done'].includes(cube.hint)); }
}
/** Every new pose of the arm in use comes through here. */
function onPose(q: Pose) {
  pose = { ...q };
  poseAt = performance.now();
  const t = fk(q);
  scene.send({ type: 'pose', role: 'follower', q: cube.arm(q) });
  if (leader.rides) onLeader({ ...q });
  cubeHint();
  if (!teleop()) sliders(q);
  $('tip').textContent = `tip  x ${t.x.toFixed(1)}  y ${t.y.toFixed(1)}  z ${t.z.toFixed(1)} cm`;
  if (mission.key === 'i2') maths(q, performance.now() - moved.at < (usb.arm ? 9000 : 100) ? moved.m : null);
  remember(q);
}
/** The joint a slider moved last. In the mission about the equations, they show what it changes. */
const moved: { m: Motor | null; at: number } = { m: null, at: -1e9 }, maths = equation($('maths'), $('mathsNow'));
const LEGEND = '<i></i> The joint can go here now &nbsp; <i class="no"></i> The table or the arm itself is in the way';
for (const m of MOTORS) input(m).oninput = () => {
  const v = Number(input(m).value);
  Object.assign(moved, { m: m === 'gripper' ? null : m, at: performance.now() });
  if (usb.arm && !teleop()) return void slideTo(m, v, controls);
  const lead = teleop(), r = lead ? turn(leader.q, m, v) : screen.slide(m, v);
  if (lead) onLeader({ ...leader.q, [m]: r.v });
  input(m).value = String(Math.round(r.v));
  $('freeNote').classList.toggle('stop', !!r.near);
  $('freeNote').innerHTML = r.near ? stopped(MOTOR_INFO[m].name, r.v, r.near, unit(m)) : LEGEND;
};
/** While a program runs: it let go of the real arm, so the sliders may move it. */
let free = false;
/** The program moves the real arm again. */
async function taken() {
  if (!free) return;
  free = false;
  await endSlide();
  controls();
}
$('loosen').onclick = async () => {
  try { if (usb.arm && (await relaxReal(usb.arm))) toast('✋ The arm is loose. Move it by hand.'); } catch (e) { toast(`⚠️ ${(e as Error).message}`, 6000); }
};

// ---- the leader, in the teleoperation mission: a real one, or the sliders ----------
/** `asked`: when the program last read it. `rides`: the on-screen leader goes where the follower goes, back to the start. */
const leader = { q: { ...HOME } as Pose, at: 0, asked: -1e9, rides: false };
const teleop = hasLeader;
function onLeader(q: Pose) {
  leader.q = q;
  leader.at = performance.now();
  scene.send({ type: 'pose', role: 'leader', q });
  if (teleop()) sliders(q);
}
function leaderChanged() {
  const real = !!leaderUsb.arm, { state } = leaderUsb.link;
  $('leaderBar').hidden = !teleop();
  $('leaderText').innerHTML = real ? '✅ Connected. Move it: the grey arm in the picture moves too.' : 'Not connected. The arrow buttons and sliders lead instead.';
  $('leaderUsb').textContent = real ? 'Disconnect' : state === 'connecting' ? 'Connecting…' : '🔌 Connect the leader';
  $<HTMLButtonElement>('leaderUsb').disabled = state === 'connecting' || (real && !!running);
  look($('leaderUsb'), real);
  $('handsTitle').textContent = teleop() ? 'The leader’s joints' : 'Move the arm';
}
let unfollowLeader: (() => void) | null = null;
leaderUsb.addEventListener('change', () => {
  const { state } = leaderUsb.link;
  if (state === 'connecting') return leaderChanged();
  if (running && teleop()) stop();
  unfollowLeader?.();
  unfollowLeader = leaderUsb.arm ? follow(onLeader, leaderUsb) : null;
  if (state === 'ready') toast('🎮 Your leader is connected!');
  if (state === 'error') notConnected(leaderUsb);
  controls();
  if (state === 'ready') allConnected();
});
$('leaderUsb').onclick = async () => {
  if (leaderUsb.arm) await leaderUsb.disconnect();
  else if (!leaderUsb.supported) await ask('Use Chrome or Edge on a computer', '<p>Only these browsers can talk to the arm over USB. The sliders work everywhere.</p>', 'OK', 'Close');
  else if (await ask('🎮 Connect the leader', '<p>The leader is the arm with the <b>handle and trigger</b>. When it is connected, move the leader by hand and check that the grey arm in the picture moves.</p>', 'Next')) await connectArm(leaderUsb);
};

// ---- graphs: one small one per joint, because their units and ranges differ ------------
const SPAN = 20; // seconds shown
const history: { t: number; q: Pose; lead?: Pose }[] = [];
const clock = () => performance.now() / 1000;
let runFrom = 0, pointed: number | null = null;
function remember(q: Pose) {
  const t = clock();
  if (history.length && t - history[history.length - 1].t < 0.035) return;
  history.push({ t, q: { ...q }, lead: teleop() ? { ...leader.q } : undefined });
  if (history.length > 20000) history.splice(0, 5000);
}
$('graphs').innerHTML = MOTORS.map((m) => `<figure><figcaption><i class="jname" data-m="${m}">${MOTOR_INFO[m].name}</i><span id="n-${m}"></span></figcaption><canvas id="g-${m}" role="img" aria-label="${MOTOR_INFO[m].name}: angle over the last ${SPAN} seconds"></canvas></figure>`).join('');
const plots = MOTORS.map((m) => {
  const cv = $<HTMLCanvasElement>(`g-${m}`);
  cv.onpointermove = (e) => { pointed = e.offsetX / cv.clientWidth; };
  cv.onpointerleave = () => { pointed = null; };
  return { m, cv, g: cv.getContext('2d')! };
});
function graphs() {
  if (document.hidden) return;
  const now = clock();
  let first = history.length;
  while (first > 0 && now - history[first - 1].t < SPAN) first--;
  const rows = history.slice(Math.max(0, first - 1));
  const at = pointed === null ? null : rows.reduce<(typeof rows)[0] | null>((a, r) => (!a || Math.abs(r.t - (now - SPAN * (1 - pointed!))) < Math.abs(a.t - (now - SPAN * (1 - pointed!))) ? r : a), null);
  for (const { m, cv, g } of plots) {
    const k = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight, [lo, hi] = MOTOR_INFO[m].range;
    if (!w) continue;
    if (cv.width !== Math.round(w * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, w, h);
    const y = (v: number) => h - 5 - ((v - lo) / (hi - lo)) * (h - 10), x = (t: number) => w - ((now - t) / SPAN) * w;
    g.strokeStyle = '#dbe3ee'; g.lineWidth = 1;
    const mid = m === 'gripper' ? 50 : 0;
    g.beginPath(); g.moveTo(0, y(mid)); g.lineTo(w, y(mid)); g.stroke();
    g.fillStyle = '#5b6478'; g.font = '10px ui-monospace, monospace';
    g.fillText(`${hi}${unit(m)}`, 4, 12); g.fillText(`${lo}${unit(m)}`, 4, h - 4);
    if (teleop()) {
      g.strokeStyle = '#c2410c'; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath();
      let on = false;
      for (const r of rows) { if (r.lead) { if (on) g.lineTo(x(r.t), y(r.lead[m])); else g.moveTo(x(r.t), y(r.lead[m])); } on = !!r.lead; }
      if (on) g.lineTo(w, y(leader.q[m]));
      g.stroke(); g.setLineDash([]);
    }
    g.strokeStyle = '#2563eb'; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath();
    rows.forEach((r, i) => (i ? g.lineTo(x(r.t), y(r.q[m])) : g.moveTo(x(r.t), y(r.q[m]))));
    g.lineTo(w, y(pose[m])); g.stroke();
    if (at) {
      g.strokeStyle = '#8a93a6'; g.lineWidth = 1; g.beginPath(); g.moveTo(x(at.t), 0); g.lineTo(x(at.t), h); g.stroke();
      g.fillStyle = '#2563eb'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x(at.t), y(at.q[m]), 4, 0, 7); g.fill(); g.stroke();
    }
    $(`n-${m}`).textContent = `${(at?.q ?? pose)[m].toFixed(0)}${unit(m)}`;
  }
  $('graphAt').textContent = at ? `${(now - at.t).toFixed(1)} seconds ago` : teleop() ? 'Blue line: follower. Orange dashes: leader.' : 'Point at a graph to read the values.';
}
setInterval(graphs, 80);
$('csv').onclick = () => {
  const rows = history.filter((r) => r.t >= runFrom);
  if (rows.length < 2) return toast('Move the arm or run a mission first.');
  const head = ['time_s', ...MOTORS.map((m) => `${MOTOR_INFO[m].key}_${m === 'gripper' ? 'percent' : 'deg'}`), 'tip_x_cm', 'tip_y_cm', 'tip_z_cm', ...(rows[0].lead ? MOTORS.map((m) => `leader_${MOTOR_INFO[m].key}`) : [])];
  const body = rows.map(({ t, q, lead }) => { const p = fk(q); return [(t - rows[0].t).toFixed(3), ...MOTORS.map((m) => q[m].toFixed(2)), p.x.toFixed(2), p.y.toFixed(2), p.z.toFixed(2), ...(lead ? MOTORS.map((m) => lead[m].toFixed(2)) : [])].join(','); });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([[head.join(','), ...body].join('\n')], { type: 'text/csv' }));
  a.download = `robot-mission-${mission.n}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

// ---- how low the real arm may go -------------------------------------------------------
function depth() {
  setUsualDepth(teleop() && leaderUsb.arm ? TELEOP_DEEPER : 0);
  $('depthBar').hidden = !usb.arm;
  $('depthBar').classList.toggle('low', extraDepth() > 0);
  $('depthNote').textContent = extraDepth() ? `⚠️ ${depthChosen() ? 'The arm' : 'With a real leader, the follower'} may go ${extraDepth()} cm lower than usual, so it can hit the table. Move slowly and keep a hand near Stop.` : 'The arm stops just above the table. If it stops too early, calibrate it again or let it go lower.';
  document.querySelectorAll<HTMLButtonElement>('#depth button').forEach((b) => { const on = Number(b.dataset.cm) === extraDepth(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
}
$('depth').innerHTML = DEEPER.map((d) => `<button class="pill" data-cm="${d}">${d ? `${d} cm lower` : 'Normal'}</button>`).join('');
document.querySelectorAll<HTMLButtonElement>('#depth button').forEach((b) => (b.onclick = async () => {
  const cm = Number(b.dataset.cm);
  if (cm > extraDepth() && !(await ask(`Let the arm go ${cm} cm lower?`, '<p>The website can’t see the table. It works out the height from the joint angles.</p><p>With this setting the arm <b>can push into the table</b>. Move slowly, and press Stop if it touches.</p>', 'Let it go lower', 'Cancel'))) return;
  setExtraDepth(cm);
  depth();
}));

// ---- which robot ---------------------------------------------------------------------
let unfollow: (() => void) | null = null;
function robotChanged() {
  const real = !!usb.arm;
  unfollow?.();
  unfollow = real ? follow(onPose) : null;
  if (!real) onPose(screen.q);
  controls();
}
/** The buttons in the connection box: loud while something is missing, quiet once it is there. */
function look(b: HTMLElement, there: boolean) { b.classList.toggle('sun', !there); b.classList.toggle('soft', there); }
function followerChanged() {
  const { state } = usb.link, real = !!usb.arm, b = $<HTMLButtonElement>('followerUsb');
  $('where').textContent = real ? '✅ Connected. The mission moves your real arm.' : !usb.supported ? 'Needs Chrome or Edge on a computer.' : setup ? 'Not connected yet.' : 'You are using the on-screen arm.';
  b.textContent = real ? 'Disconnect' : state === 'connecting' ? 'Connecting…' : '🔌 Connect the follower';
  b.disabled = state === 'connecting' || (real && !!running);
  look(b, real);
  $('screenBar').hidden = real;
  $<HTMLButtonElement>('begin').disabled = !real;
  $('connectTitle').textContent = !usb.arm && state === 'connecting' ? 'One moment, connecting your robot…' : real && missing() ? 'Now connect the leader' : 'First, connect your robot';
}
// ---- first the robot, then the mission ----
let setup = true;
/** The big connection box in place of the mission, or a small one above it. */
function connecting(on: boolean) {
  setup = on;
  $('connect').classList.toggle('setup', on);
  $('work').hidden = on;
  document.body.classList.toggle('connecting', on);
  followerChanged();
}
const missing = () => (usb.arm ? teleop() && !leaderUsb.arm : true);
/** Everything this mission can use is there: no need to press Start as well. */
function allConnected() { if (setup && !missing()) connecting(false); }
$('followerUsb').onclick = () => $('usb').click();
$('begin').onclick = () => { connecting(false); scrollTo(0, 0); };
usb.addEventListener('change', () => {
  if (running) stop();
  if (usb.link.state !== 'connecting') robotChanged();
  else followerChanged();
  if (usb.link.state === 'ready') allConnected();
});
screen.onPose = (q) => { if (!usb.arm) onPose(q); };
$('useScreen').onclick = $('begin').onclick;
$('clearTrail').onclick = () => scene.send({ type: 'trail', mode: 'clear' });
$('resetCube').onclick = cubeBack;
let pilot = true; // in the camera mission: only the cameras, or the whole arm
$('camView').onclick = () => { pilot = !pilot; cameras(); };
function cameras() {
  const on = hasCameras() && pilot, below = on && camerasBelow();
  $('camView').hidden = !hasCameras();
  $('camView').textContent = camerasBelow() ? (pilot ? '✕ Hide the cameras' : '🎥 Show the cameras') : pilot ? '🤖 Show the whole arm' : '🎥 Cameras only';
  $('nextView').hidden = on && !below;
  $('tip').hidden = on || camerasBelow();
  $('viewWrap').classList.toggle('tall', below);
  showFeeds(on, below);
}
const steer = jog($('jog'), () => leader.q, (q) => onLeader(q), $('viewWrap'));
const VIEWS: View[] = ['start', 'front', 'side', 'top'];
let view = 0;
$('nextView').onclick = () => scene.send({ type: 'view', name: VIEWS[(view = (view + 1) % VIEWS.length)] });

// ---- the editor -------------------------------------------------------------------------
const editor = codeEditor($('editor'), () => run(), (code) => {
  keepCode(code);
  readParams();
});
function keepCode(code: string) {
  if (code === mission.code) delete progress.code[mission.key];
  else progress.code[mission.key] = code;
  save();
  $('edited').hidden = !progress.code[mission.key];
}
function setCode(code: string) {
  editor.set(code);
  $('edited').hidden = !progress.code[mission.key];
  readParams();
}
$('reset').onclick = () => { delete progress.code[mission.key]; save(); setCode(mission.code); if (!running) cubeBack(); };

// ---- the mission's buttons and number boxes: they set the variables at the top of the program ----
function change(v: string, value: string | number) {
  const code = setParam(editor.code(), v, value);
  editor.set(code);
  keepCode(code);
  readParams();
  if (!running && hasCube()) cubeBack();
}
function drawParams() {
  const box = $('params');
  box.replaceChildren(...mission.params.map((p) => {
    const row = document.createElement('div');
    row.className = 'param';
    row.dataset.v = p.v;
    if ('options' in p) {
      row.classList.add('wide');
      row.innerHTML = `<b id="pl-${p.v}">${p.label}</b><div class="opts" role="group" aria-labelledby="pl-${p.v}">${p.options.map(([text, value]) => `<button class="pill" data-value="${value}">${text}</button>`).join('')}</div>`;
      row.querySelectorAll('button').forEach((b, i) => (b.onclick = () => change(p.v, p.options[i][1])));
    } else {
      const decimals = p.step < 1 ? 1 : 0;
      row.innerHTML = `<label for="pn-${p.v}"><b>${p.label}</b></label><div class="num"><input type="range" min="${p.min}" max="${p.max}" step="${p.step}" aria-label="${p.label}"><span><input type="number" id="pn-${p.v}" min="${p.min}" max="${p.max}" step="${p.step}">${p.unit ? `<i>${p.unit}</i>` : ''}</span></div><small>${p.min} to ${p.max}${p.unit && ` ${p.unit}`}</small>`;
      const [slide, type] = row.querySelectorAll('input');
      slide.oninput = () => change(p.v, Number(slide.value));
      type.onchange = () => {
        const n = Number(type.value);
        if (type.value === '' || !Number.isFinite(n)) return readParams();
        const inside = Math.max(p.min, Math.min(p.max, n));
        if (inside !== n) toast(`${p.label}: from ${p.min} to ${p.max}${p.unit}.`);
        change(p.v, Number(inside.toFixed(decimals)));
        type.value = String(Number(inside.toFixed(decimals)));
      };
    }
    return row;
  }));
}
function readParams() {
  for (const p of mission.params) {
    const row = document.querySelector<HTMLElement>(`#params [data-v="${p.v}"]`);
    if (!row) continue;
    const now = getParam(editor.code(), p.v);
    row.classList.toggle('lost', now === null);
    row.title = now === null ? 'Your program sets this in its own way. “Original code” brings the button back.' : '';
    row.querySelectorAll<HTMLButtonElement>('.opts button').forEach((b) => { b.classList.toggle('on', b.dataset.value === now); b.setAttribute('aria-pressed', String(b.dataset.value === now)); });
    row.querySelectorAll('input').forEach((x) => { if (document.activeElement !== x || x.type === 'range') x.value = now ?? ''; });
    row.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input, button').forEach((x) => (x.disabled = now === null || !!running));
  }
}

type Mood = '' | 'ok' | 'bad' | 'warn';
function say(html: string, mood: Mood = '') { $('exa').innerHTML = html; $('exa').className = `bubble ${mood}`; }

function nodes() {
  const list = mission.track === 'basic' ? BASIC : MIDDLE;
  const n = mine(progress.stars, mission.track);
  $('stars').textContent = `${n}/${list.length}`;
  bar($('missionBar'), Math.floor((n / list.length) * 100));
  $('missionPct').textContent = `${n} of ${list.length} done`;
  $('nodes').innerHTML = list.map((m) => `<button class="node${m === mission ? ' on' : ''}${progress.stars[m.key] ? ' done' : ''}" data-m="${m.key}" style="--c:${m.color}"${m === mission ? ' aria-current="true"' : ''}><span class="dot">${m.emoji}</span><span class="no">${m.n}</span><span class="lbl">${m.title}<span class="sr">${progress.stars[m.key] ? ' (done)' : ''}</span></span></button>`).join('');
  document.querySelectorAll<HTMLElement>('#nodes .node').forEach((b) => (b.onclick = () => open(b.dataset.m!)));
}
let first = true;
function open(key: string) {
  if (running) stop();
  mission = MISSIONS.find((x) => x.key === key) ?? MISSIONS[0];
  const m = mission, list = m.track === 'basic' ? BASIC : MIDDLE, n = m.n, guide = m.track === 'basic' ? './' : 'intermediate.html';
  document.querySelectorAll<HTMLElement>('.levels a').forEach((a) => { const on = a.dataset.track === m.track; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  document.querySelectorAll<HTMLAnchorElement>('.to-guide').forEach((a) => (a.href = guide));
  $<HTMLDetailsElement>('codeBox').open = m.track === 'middle';
  window.history.replaceState(null, '', `?m=${m.key}`);
  $('mission').style.setProperty('--c', m.color);
  $('mission').innerHTML = `<div class="kick">MISSION ${m.n} · ${m.short.toUpperCase()}</div><h2><span class="em">${m.emoji}</span>${m.title}</h2>
    <p>${m.text}</p><div class="try">${m.hint}</div>
    <div class="nav">${n > 1 ? '<button class="btn soft" id="prev">← Previous</button>' : ''}${n < list.length ? `<button class="btn soft" id="next">Mission ${n + 1} →</button>` : ''}<span id="way"></span><a href="${stageLink(m.track, n, 'theory')}">📘 Read about this in the guide</a></div>`;
  tutorial(m.key, m.title, !!progress.stars[m.key]);
  way();
  document.getElementById('prev')?.addEventListener('click', () => open(list[n - 2].key));
  document.getElementById('next')?.addEventListener('click', () => open(list[n].key));
  // Basic says “fingertip”, Intermediate says “gripper”
  document.querySelectorAll<HTMLElement>('.jname').forEach((e) => (e.textContent = (e.dataset.emoji ?? '') + jointName(e.dataset.m as Motor, m.track === 'basic')));
  for (const j of MOTORS) { input(j).setAttribute('aria-label', jointName(j, m.track === 'basic')); $(`g-${j}`).setAttribute('aria-label', `${jointName(j, m.track === 'basic')}: angle over the last ${SPAN} seconds`); }
  drawParams();
  $('fileName').textContent = m.file;
  setCode(progress.code[m.key] ?? m.code);
  $('out').textContent = '';
  say('Choose your settings. What do you think will happen? Then press <b>▶ Run</b>.');
  scene.send({ type: 'plan', at: [] });
  scene.send({ type: 'balls', at: [] });
  scene.send({ type: 'trail', mode: 'off' });
  scene.send({ type: 'trail', mode: 'clear' });
  cubeBack();
  scene.send({ type: 'leader', on: teleop() && (!hasCameras() || camerasBelow()) });
  cameras();
  $('freeNote').classList.remove('stop');
  $('freeNote').innerHTML = LEGEND;
  moved.at = -1e9;
  $('maths').hidden = $('mathsNow').hidden = m.key !== 'i2';
  document.body.classList.toggle('with-maths', m.key === 'i2');
  for (const j of FIVE) input(j).parentElement!.style.cssText = m.key === 'i2' ? `--j:${COLOR[j]};color:${COLOR[j]}` : '';
  if (m.key === 'i2') maths(pose);
  if (teleop()) { if (!leaderUsb.arm) onLeader(hasCameras() ? { ...HOME, ...ik({ x: 18, y: 0, z: 14 }, 88)!.q, gripper: 80 } : { ...pose }); }
  else sliders(pose);
  $('connectFor').textContent = `MISSION ${n} · ${m.title.toUpperCase()}`;
  $('connect').style.setProperty('--c', m.color);
  $('connectText').innerHTML = teleop() ? 'This mission uses <b>two arms</b>: you move the <b>leader</b>, and the <b>follower</b> copies it. Plug both into this computer and switch the power on. No leader arm? Connect only the follower.' : 'Plug the arm into this computer with its USB cable and switch its power on. Then press the button.';
  controls();
  nodes();
  // ask again only when this mission can use an arm that isn't there yet
  connecting(missing() && (first || setup || !!usb.arm));
  first = false;
}
/** Beside the mission: the way on once it is done. */
function way(justDone = false) {
  const ready = !!progress.stars[mission.key];
  $('way').innerHTML = ready ? onwards() : '▶ Run the program to finish this mission';
  $('doneBar').hidden = !(ready && justDone);
  if (justDone) $('doneBar').innerHTML = `<b>⭐ Mission ${mission.n} is done!</b>${onwards()}`;
}
/** After the mission: the way back to the lessons. */
function onwards() {
  const { track, n } = mission;
  const rest = stageDone(progress, track, n) ? '' : `<a class="btn soft" href="${stageLink(track, n, nextStep(progress, track, n)!)}">📘 Finish stage ${n} (${stagePart(progress, track, n).percent} %)</a> `;
  return rest + (n < count(track) ? `<a class="btn sun" href="${stageLink(track, n + 1)}">Next: stage ${n + 1} →</a>` : `<a class="btn sun" href="${track === 'basic' ? './#cert' : 'intermediate.html#cert'}">🏆 Your certificate →</a>`);
}

// ---- running a program ----------------------------------------------------------------------
let python3: Worker, ready = false;
function status(kind: '' | 'ok' | 'warn' | 'bad', text: string) { $('status').className = `pill status ${kind}`; $('statusText').textContent = text; }
function controls() {
  $<HTMLButtonElement>('run').disabled = !ready || !!running;
  $<HTMLButtonElement>('stop').disabled = !running;
  $('halt').hidden = !(running && usb.arm);
  const slide = teleop() ? !leaderUsb.arm : !running || (usb.arm ? free : screen.loose);
  $('loosen').hidden = teleop() || !usb.arm || !slide;
  MOTORS.forEach((m) => (input(m).disabled = !slide));
  $('jog').hidden = !teleop() || !!leaderUsb.arm;
  cubeHint();
  steer(slide);
  readParams();
  leaderChanged();
  followerChanged();
  depth();
  $('handsNote').textContent = teleop() ? (leaderUsb.arm ? 'These follow your leader arm.' : 'Press Run, then move these. The follower copies them.') : usb.arm ? (slide ? 'Move a slider and your real arm follows, slowly. Stop with the red button or Esc.' : 'The program is moving your real arm. The sliders come back when it is done.') : slide ? 'Move the sliders to move the arm.' : 'The motors are holding the arm. The sliders come back when it relaxes.';
}
function boot() {
  ready = false;
  status('warn', 'Loading Python…');
  python3 = new Worker(new URL('./py/worker.ts', import.meta.url), { type: 'module' });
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
async function run() {
  if (!ready || running || setup) return;
  if (usb.arm) {
    if (mission.moves && !(await readyToMove())) return;
    await endSlide();
    if (!ready || running) return;
  }
  free = false;
  $('doneBar').hidden = true;
  $('out').textContent = '';
  editor.mark(0);
  scene.send({ type: 'balls', at: [] });
  scene.send({ type: 'plan', at: [] });
  scene.send({ type: 'trail', mode: 'off' });
  scene.send({ type: 'trail', mode: 'clear' });
  banner('');
  blocked = false;
  runFrom = clock();
  screen.loose = false;
  running = { abort: new AbortController(), tilt: 40 };
  status('warn', 'Running');
  say(teleop() ? '🎮 Get ready: you move the leader!' : 'Watch the robot! 👀');
  controls();
  if (teleop()) $('viewWrap').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); // the person steers: robot, cameras and buttons in one screen
  python3.postMessage({ type: 'run', code: editor.code() });
}
function stop() {
  if (!running) return;
  const mine = running;
  running.abort.abort();
  usb.arm?.hold().catch(() => undefined);
  // The program ends at its next request. One that never asks for anything is ended here.
  setTimeout(() => {
    if (running !== mine) return;
    python3.terminate();
    finished([0, 'Stopped']);
    boot();
    controls();
  }, 1200);
}
function finished(error: [number, string] | null) {
  if (!running) return;
  const stopped = running.abort.signal.aborted;
  running = null;
  leader.rides = false;
  free = false;
  banner('');
  scene.send({ type: 'trail', mode: 'off' });
  if (!usb.arm) screen.loose = true;
  status('ok', 'Ready');
  controls();
  if (stopped) {
    print('■ stopped');
    say('Stopped. The arm is holding still.', 'warn');
  } else if (error) {
    const [line, text] = error;
    print(`${line ? `Line ${line}: ` : ''}${text}`);
    say('', 'bad');
    const where = document.createElement('b');
    where.className = 'err';
    where.textContent = line ? `Line ${line}. ` : '';
    $('exa').append(where, text);
    if (line) editor.mark(line);
  } else if (mustDeliver() && !usb.arm && !cube.good) say(hasCameras() ? 'Time is up, and the cube isn’t on the target yet. Give yourself more time, and try again.' : 'The program finished, but the cube isn’t on the target yet. Which step went wrong?', 'warn');
  else {
    const fresh = !progress.stars[mission.key];
    progress.stars[mission.key] = Date.now();
    save();
    nodes();
    way(true);
    say(`${fresh ? '⭐ Mission complete! ' : 'Done! '}Now try the challenge above, or go on to the next stage.`, 'ok');
    if (fresh) confetti();
  }
}
$('run').onclick = () => { run(); };
$('stop').onclick = stop;
boot();

function banner(big: string, small = '', kind = '') {
  const b = $('viewBanner');
  b.hidden = !big;
  b.className = kind;
  b.querySelector('.b')!.textContent = big;
  b.querySelector('.s')!.textContent = small;
}

// ---- what a program can ask for ------------------------------------------------------------------
type Angles = Record<string, number>;
const fromKeys = (a: Angles) => Object.fromEntries(MOTORS.filter((m) => a[MOTOR_INFO[m].key] !== undefined).map((m) => [m, a[MOTOR_INFO[m].key]])) as Partial<Pose>;
const toKeys = (q: Partial<Pose>) => Object.fromEntries((Object.keys(q) as Motor[]).map((m) => [MOTOR_INFO[m].key, q[m]])) as Angles;
const within = (r: Robot, m: Motor, v: number) => { const [lo, hi] = r.limits(m); return Math.max(lo, Math.min(hi, v)); };
let blocked = false;
/** Shows a button on the robot stage and waits for it. */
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
const LOST = 'That point is out of reach';

const asks: Record<string, (...a: any[]) => unknown> = {
  number: async (text: string, low: number, high: number) => {
    const n = await askNumber(text, low, high, running!.abort.signal);
    if (n === null) throw new Fail('No number was chosen, so the program ended.');
    return n;
  },
  leader: async () => {
    leader.asked = performance.now();
    const r = robot(), arm = leaderUsb.arm;
    if (arm && performance.now() - leader.at > 100) onLeader(await arm.pose());
    return toKeys(Object.fromEntries(MOTORS.map((m) => [m, within(r, m, leader.q[m])])));
  },
  has_leader: teleop,
  /** Not for a real leader: a person brings that one back. */
  leader_rides: (on: boolean) => { leader.rides = on && !leaderUsb.arm; return !leaderUsb.arm; },
  async leader_relax() {
    const arm = leaderUsb.arm;
    if (arm && (await arm.web.isStiff()) && !(await relaxReal(arm))) throw new Fail('The leader was not relaxed, so the program ended.');
  },
  async track(a: Angles) {
    await taken();
    try {
      await robot().step(fromKeys(a));
      if (blocked) banner('');
      blocked = false;
      return true;
    } catch (e) {
      if (!(e instanceof Fail)) throw e;
      if (!blocked) banner('✋ Follower waits', usb.arm ? 'The table is in the way. Raise the leader. Is there still space? Change “Lowest point” below.' : camerasBelow() ? 'The table is in the way. It goes on a little higher.' : 'The table is in the way. Raise the leader.');
      blocked = true;
      return false;
    }
  },
  async teach(text: string) {
    const { signal } = running!.abort;
    await pressed(text, signal);
    await endSlide();
    const r = robot(), now = await r.pose(), taught = running!.taught;
    const q = Object.fromEntries(MOTORS.map((m) => [m, within(r, m, now[m])])) as Pose;
    const c = chain(q);
    if (Math.min(c.tip.z, c.wrist.z - 2) < floorOf(r)) { toast('🔼 That is too close to the table. Raise the arm a little and save again.', 5000); return false; }
    try {
      if (taught) guard(r, taught, q);
    } catch {
      toast('🔼 The way here from the last waypoint goes through the table. Choose a higher place.', 5000);
      return false;
    }
    running!.taught = q;
    return toKeys(q);
  },
  async move(a: Angles, seconds: number, even: boolean) {
    const { signal } = running!.abort;
    await taken();
    await robot().move(fromKeys(a), Math.max(0, seconds), !even, signal);
  },
  async step(a: Angles) { await taken(); await robot().step(fromKeys(a)); },
  // while copying a leader, the reading the picture just used is fresh enough: more copies per second
  read: async () => toKeys(teleop() && performance.now() - poseAt < 60 ? pose : await robot().pose()),
  async relax() {
    const r = robot();
    // from here on the arm can be placed by hand or, if the person prefers, with the sliders
    if (usb.arm) { await relaxReal(usb.arm, 'Use the sliders instead'); free = true; }
    else await r.relax();
    controls();
  },
  async hold() { await taken(); await robot().hold(); controls(); },
  ik(x: number, y: number, z: number, tilt?: number | null) {
    const r = ik({ x, y, z }, tilt ?? running!.tilt);
    if (!r) throw new Fail(`${LOST}: ${x.toFixed(1)} forward, ${y.toFixed(1)} left, ${z.toFixed(1)} up.`);
    running!.tilt = r.tilt;
    return toKeys(r.q);
  },
  top_speed: () => (usb.arm ? TOP_SPEED : null),
  fk(a: Angles) { const p = fk({ ...HOME, ...fromKeys(a) }); return [p.x, p.y, p.z]; },
  send: (bytes: number[]) => robot().talk(bytes),
  pen: (mode: string) => scene.send({ type: 'trail', mode: mode === 'on' || mode === 'rainbow' || mode === 'clear' ? mode : 'off' }),
  cube: (x: number, y: number) => cube.put(x, y),
  target: (x: number, y: number) => cube.aim(x, y),
  cube_home: () => cube.good && !cube.held,
  plan: (points: number[][]) => scene.send({ type: 'plan', at: points.map(([x, y, z]) => ({ x, y, z })) }),
  async photo() {
    const rgb = await scene.photo();
    if (!rgb) throw new Fail('The camera needs 3D graphics, and this browser can’t show them.');
    return [...rgb];
  },
  balls: (points: number[][], states: BallState[], names: string[]) => scene.send({ type: 'balls', at: points.map(([x, y, z], i) => ({ x, y, z, state: states[i] ?? 'idle', label: names[i] })) }),
  banner,
  input: (text: string) => prompt(text) ?? '',
};
async function answer({ id, name, args }: { id: number; name: string; args: unknown[] }) {
  const mine = running, reply = (ok: boolean, value: unknown) => python3.postMessage({ type: 'reply', id, ok, value });
  if (!mine || mine.abort.signal.aborted) return reply(false, 'Stopped');
  try {
    const value = await asks[name](...args);
    reply(!mine.abort.signal.aborted, mine.abort.signal.aborted ? 'Stopped' : value ?? null);
  } catch (e) {
    reply(false, e instanceof Stopped ? 'Stopped' : e instanceof Error ? e.message : String(e));
  }
}

news.addEventListener('progress', () => {
  nodes();
  way(!$('doneBar').hidden);
  const code = progress.code[mission.key] ?? mission.code;
  if (!running && editor.code() !== code) setCode(code);
});
account();
// an arm connected on another page is still there: no need to ask again
resume([usb, leaderUsb]);
robotChanged();
// without a mission in the address: the first one that isn't done
open(new URLSearchParams(location.search).get('m') ?? (BASIC.find((m) => !progress.stars[m.key]) ?? BASIC[0]).key);
