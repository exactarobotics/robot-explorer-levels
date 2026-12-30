// The Basic guide and its simulations.
import { HOME, jointName, MOTOR_INFO, MOTORS, type Motor, type Pose } from '../arm.ts';
import { animate, fit, FONT, pointer } from '../canvas.ts';
import { $, confetti, endSlide, onRealArm, relaxReal, slideGoal, slideTo, toast } from '../common.ts';
import { Cube, pickAndPlace, STEPS } from '../cube.ts';
import { fk, ik, type Point } from '../kin.ts';
import { follow, sleep, smooth, usb, type Robot } from '../robot.ts';
import { turn } from '../safe.ts';
import { arm3d } from '../scene/scene.ts';
import { basic } from './basic.ts';
import { during, jointSliders, robot, runner, slider, twoLink, type Two } from './kit.ts';
import { build } from './page.ts';

build(basic, [
  ['🦴', 'Joint', 'A place where the arm bends or turns. Each one has its own motor'],
  ['⚙️', 'Motor', 'Turns a joint to the angle you ask for, and can say where it is'],
  ['🤏', 'Fingertip', 'The end of the robot’s hand. It opens and closes to hold things. Engineers call it the gripper'],
  ['📍', 'Waypoint', 'A place the robot remembers and can go back to'],
  ['🛤️', 'Path', 'The way the hand takes between two points'],
  ['🌊', 'Sinusoidal', 'Shaped like a wave, up and down again and again'],
  ['📦', 'Pick and place', 'Take something here and put it down there'],
  ['🕹️', 'Leader', 'The arm a person moves in teleoperation'],
  ['🦾', 'Follower', 'The arm that copies the leader'],
  ['⏱️', 'Delay', 'The time between what you do and what the robot does'],
]);
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const loosen = (id: string, text: string) => ($(id).onclick = async () => {
  try { if (usb.arm && (await relaxReal(usb.arm))) toast(text); } catch (e) { toast(`⚠️ ${(e as Error).message}`, 6000); }
});

// ---- robot or not? ----
{
  const cards: [string, string, boolean, string][] = [
    ['🧹', 'Robot vacuum', true, 'It feels walls (sense), plans its way (think) and drives (act).'],
    ['🍞', 'Toaster', false, 'It heats for a set time. It never looks at the bread, so “sense” is missing.'],
    ['🚗', 'Self-driving car', true, 'Cameras sense, a computer decides, motors steer and brake.'],
    ['📺', 'Television', false, 'It shows pictures but doesn’t sense the world or move in it.'],
    ['🚪', 'Automatic door', true, 'A simple one! It sees you, decides and opens. Some people say it is too simple to be called a robot. What do you think?'],
    ['🚲', 'Bicycle', false, 'You do all the sensing, thinking and pushing.'],
  ];
  let at = -1;
  const done = new Set<number>(), say = $('r-say'), yes = $<HTMLButtonElement>('r-yes'), no = $<HTMLButtonElement>('r-no');
  $('r-cards').innerHTML = cards.map(([e, n], i) => `<button class="pill" data-i="${i}">${e} ${n}</button>`).join('');
  const all = [...$('r-cards').querySelectorAll('button')];
  const score = () => ($('r-score').textContent = `${done.size} / ${cards.length}`);
  score();
  all.forEach((b, i) => (b.onclick = () => {
    at = i;
    all.forEach((x) => x.classList.toggle('on', x === b));
    yes.disabled = no.disabled = false;
    say.innerHTML = `${cards[i][0]} <b>${cards[i][1]}</b>: does it sense, think <b>and</b> act?`;
  }));
  const answer = (robot: boolean) => {
    const [e, n, is, why] = cards[at];
    if (robot !== is) { say.innerHTML = `🤔 Look again at the ${n.toLowerCase()}: what does it sense, and what does it decide?`; return; }
    say.innerHTML = `✅ ${e} ${why}`;
    all[at].textContent = `✓ ${e} ${n}`;
    yes.disabled = no.disabled = true;
    done.add(at);
    score();
    if (done.size === cards.length) confetti();
  };
  yes.onclick = () => answer(true);
  no.onclick = () => answer(false);
}

// ---- 1: six sliders, six motors ----
{
  const WHAT: Record<Motor, string> = {
    shoulder_pan: 'The <b>base</b> turns the whole arm left and right, like your body turning on a chair.',
    shoulder_lift: 'The <b>shoulder</b> leans the whole arm forward and back. It carries the most weight.',
    elbow_flex: 'The <b>elbow</b> folds and stretches the arm, so the hand gets nearer or further away.',
    wrist_flex: 'The <b>wrist bend</b> nods the hand up and down, to look at the table or straight ahead.',
    wrist_roll: 'The <b>wrist twist</b> rolls the hand like a key in a lock. The tip hardly moves.',
    gripper: 'The <b>fingertip</b> opens and closes to hold things. 0% is closed, 100% wide open. Engineers call it the gripper.',
  };
  const { scene, arm } = robot('a1', HOME);
  const ball = fk({ shoulder_pan: -35, shoulder_lift: 5, elbow_flex: 35, wrist_flex: 20 }); // so it can always be reached
  scene.send({ type: 'balls', at: [{ ...ball, state: 'next' }] });
  let touched = false;
  const run = runner(), tell = (m: Motor) => { $('a1-say').innerHTML = `${MOTOR_INFO[m].emoji} Motor ${MOTOR_INFO[m].n}: ${WHAT[m]}`; };
  const show = jointSliders('a1-sliders', MOTORS, arm.q, (m, v) => { run.stop(); tell(m); if (usb.arm) void slideTo(m, v); else return arm.slide(m, v); });
  arm.onPose = (q) => {
    scene.send({ type: 'pose', role: 'follower', q });
    show(q, slideGoal);
    if (!touched && !run.on && dist(fk(q), ball) < 2.6) {
      touched = true;
      scene.send({ type: 'balls', at: [{ ...ball, state: 'hit' }] });
      $('a1-goal').innerHTML = '🎉 <b>You touched it!</b> Several joints had to work together. In stage 2 the robot finds the angles by itself.';
      confetti();
    }
  };
  $('a1-show').innerHTML = MOTORS.map((m) => `<button class="pill num" data-m="${m}" title="${jointName(m, true)}">${MOTOR_INFO[m].n}</button>`).join(' ');
  $('a1-show').querySelectorAll('button').forEach((b) => (b.onclick = () => {
    const m = b.dataset.m as Motor;
    tell(m);
    run(async (signal) => {
      await arm.move({ ...HOME, shoulder_lift: -20 }, 0.6, false, signal);
      const mid = arm.q[m], [a, z] = m === 'gripper' ? [90, 5] : [mid + 40, mid - 40];
      for (const to of [a, z, mid]) await arm.move({ [m]: to }, 0.9, false, signal);
    });
  }));
  $('a1-reset').onclick = () => { run.stop(); arm.set(HOME); };
  let stop: (() => void) | null = null;
  usb.addEventListener('change', () => {
    const real = !!usb.arm;
    run.stop();
    $('a1-real').hidden = !real;
    $('a1-show').querySelectorAll('button').forEach((b) => (b.disabled = real));
    $('a1-reset').hidden = real;
    stop?.();
    stop = real ? follow((q) => arm.set(q)) : null;
  });
  loosen('a1-relax', '✋ The arm is loose. Move it and touch the ball!');
}

// ---- 2: tap a point, the arm goes there ----
{
  // stars as (part of the reach, angle), so every one can be reached
  const stars = [[0.88, 48], [0.62, 142], [0.42, 28], [0.78, 100]].map(([r, a]) => ({ r, a: (a * Math.PI) / 180, got: false }));
  let A = twoLink(640, 400), q: Two = [1.2, -1.4], goal: Two | null = null, bad: { x: number; y: number; t: number } | null = null;
  const c = fit('a2', (w, h) => (A = twoLink(w, h)));
  const reset = () => {
    stars.forEach((s) => (s.got = false));
    goal = bad = null;
    q = [1.2, -1.4];
    $('a2-goal').innerHTML = '⭐ Tap a star. Stars <b>0 / 4</b>. Then tap outside the dashed line!';
  };
  reset();
  $('a2-reset').onclick = reset;
  c.cv.addEventListener('pointerdown', (e) => {
    const [x, y] = pointer(c.cv, e), a = A.ik(x, y);
    if (a) { goal = a; bad = null; } else bad = { x, y, t: performance.now() };
  });
  animate(c, (now) => {
    const { g, w, h } = c, reach = A.L1 + A.L2;
    if (goal) q = q.map((v, i) => v + (goal![i] - v) * 0.12) as Two;
    g.clearRect(0, 0, w, h);
    g.setLineDash([6, 8]); g.strokeStyle = '#93c5fd'; g.lineWidth = 2;
    g.beginPath(); g.arc(A.bx, A.by, reach, Math.PI, 0); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#5b6478'; g.font = `600 12.5px ${FONT}`; g.textAlign = 'left'; g.fillText('as far as it reaches', Math.min(A.bx + reach * 0.62, w - 126), A.by - reach * 0.85);
    const tip = A.draw(g, q);
    if (goal) { // the triangle
      g.setLineDash([4, 5]); g.strokeStyle = '#8b5cf6'; g.lineWidth = 2; g.beginPath(); g.moveTo(A.bx, A.by); g.lineTo(...tip); g.stroke(); g.setLineDash([]);
    }
    for (const s of stars) {
      const x = A.bx + reach * s.r * Math.cos(s.a), y = A.by - reach * s.r * Math.sin(s.a);
      if (!s.got && Math.hypot(tip[0] - x, tip[1] - y) < 20 * A.s) {
        s.got = true;
        const n = stars.filter((o) => o.got).length;
        $('a2-goal').innerHTML = n === 4 ? '🎉 <b>All four stars!</b> You never chose an angle. The robot worked them all out.' : `⭐ Nice! Stars <b>${n} / 4</b>`;
        if (n === 4) confetti();
      }
      g.font = `${s.got ? 26 : 30}px sans-serif`; g.textAlign = 'center'; g.globalAlpha = s.got ? 0.4 : 1;
      g.fillText(s.got ? '✨' : '⭐', x, y + 10); g.globalAlpha = 1;
    }
    if (bad && now - bad.t < 1500) {
      const { x, y } = bad, right = x > w - 130;
      g.strokeStyle = '#be123c'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(x - 12, y - 12); g.lineTo(x + 12, y + 12); g.moveTo(x + 12, y - 12); g.lineTo(x - 12, y + 12); g.stroke();
      g.fillStyle = '#be123c'; g.font = `800 14px ${FONT}`; g.textAlign = right ? 'right' : 'left'; g.fillText('Out of reach!', x + (right ? -18 : 18), y - 10);
    }
    const d = q.map((v) => Math.round((v * 180) / Math.PI));
    g.fillStyle = '#1f2638'; g.font = '700 14px ui-monospace, monospace'; g.textAlign = 'left';
    g.fillText(`shoulder ${d[0]}°  elbow ${d[1]}°`, 14, 24);
  });
}

// ---- 3: mark A and B, then go ----
{
  const START: Pose = { ...HOME, shoulder_lift: -25, elbow_flex: 15, wrist_flex: 25 };
  const { scene, arm } = robot('a3', START), marks: Pose[] = [], A = $<HTMLButtonElement>('a3-a'), B = $<HTMLButtonElement>('a3-b'), go = $<HTMLButtonElement>('a3-go');
  const say = (html: string) => ($('a3-goal').innerHTML = html);
  const run = runner((on) => { show?.off(on); buttons(on); });
  const buttons = (busy = false) => { A.disabled = busy; B.disabled = busy || !marks[0]; go.disabled = busy || marks.length < 2; };
  const show = jointSliders('a3-sliders', ['shoulder_pan', 'shoulder_lift', 'elbow_flex', 'wrist_flex'], arm.q, (m, v) => { if (usb.arm) void slideTo(m, v); else return arm.slide(m, v); });
  arm.onPose = (q) => { scene.send({ type: 'pose', role: 'follower', q }); show(q, slideGoal); };
  const balls = (state: ('next' | 'hit')[] = []) => scene.send({ type: 'balls', at: marks.map((q, i) => ({ ...fk(q), state: state[i] ?? 'next', label: 'AB'[i] })) });
  const clear = () => { scene.send({ type: 'trail', mode: 'off' }); scene.send({ type: 'trail', mode: 'clear' }); };
  function reset() {
    run.stop();
    marks.length = 0;
    clear();
    balls();
    buttons();
    if (!usb.arm) arm.set(START);
    say('1️⃣ Move the arm with the sliders, then press <b>Mark A</b>.');
  }
  reset();
  $('a3-reset').onclick = reset;
  const mark = async (i: number) => {
    try {
      await endSlide();
      const q = usb.arm ? await usb.arm.pose() : { ...arm.q }, p = fk(q);
      if (p.z < 1.5) { toast('⚠️ That point is in the table. Lift the arm a little.', 4000); return; }
      if (i && dist(p, fk(marks[0])) < 4) { toast('A and B are almost the same place. Move the arm further.', 4000); return; }
      marks.length = i;
      marks[i] = q;
      clear();
      balls();
      buttons();
      say(i ? `3️⃣ The robot remembers both. Press <b>Go from A to B</b>. They are ${dist(p, fk(marks[0])).toFixed(0)} cm apart.` : '2️⃣ A is saved! Move the arm somewhere else and press <b>Mark B</b>.');
    } catch (e) { toast(`⚠️ ${(e as Error).message}`, 5000); }
  };
  A.onclick = () => mark(0);
  B.onclick = () => mark(1);
  const drive = async (r: Robot, signal: AbortSignal) => {
    clear();
    balls();
    say('🤖 Back to A…');
    await r.move(marks[0], 1.6, false, signal);
    balls(['hit']);
    scene.send({ type: 'trail', mode: 'on' });
    say('🤖 …and now from A to B.');
    await r.move(marks[1], 2.2, false, signal);
    balls(['hit', 'hit']);
    say('🎉 <b>It remembered!</b> The line is the path of its hand. Is it perfectly straight? Stage 4 is about that.');
    confetti();
  };
  go.onclick = async () => {
    if (!usb.arm) return void run((signal) => drive(arm, signal));
    buttons(true);
    show.off(true);
    await endSlide();
    if (!(await onRealArm(drive))) say('Stopped. Press <b>Go</b> to try again.');
    show.off(false);
    buttons();
  };
  let stop: (() => void) | null = null;
  usb.addEventListener('change', () => {
    const real = !!usb.arm;
    $('a3-real').hidden = !real;
    show.off(false);
    stop?.();
    stop = real ? follow((q) => arm.set(q)) : null;
    reset();
    if (real) say('1️⃣ Move your real arm with the sliders, or loosen it and use your hands. Then press <b>Mark A</b>.');
  });
  loosen('a3-relax', '✋ The arm is loose. Put it at point A.');
}

// ---- 4: three paths ----
{
  const A: Point = { x: 21, y: 13, z: 14 }, B: Point = { x: 21, y: -13, z: 14 };
  const { scene, arm } = robot('a4', { ...HOME, ...ik(A)!.q });
  let kind = 'line';
  scene.send({ type: 'view', name: 'front' });
  const h = slider('a4-h', (v) => `${v} cm`, () => plan()), n = slider('a4-n', String, () => plan());
  const at = (s: number): Point => ({
    x: A.x, y: A.y + (B.y - A.y) * s,
    z: A.z + (kind === 'curve' ? h.v * Math.sin(Math.PI * s) : kind === 'wave' ? (h.v / 2) * Math.sin(2 * Math.PI * n.v * s) : 0),
  });
  const points = () => Array.from({ length: 121 }, (_, i) => at(i / 120));
  const long = () => points().reduce((sum, p, i, all) => sum + (i ? dist(p, all[i - 1]) : 0), 0);
  const run = runner((on) => ($('a4-go').textContent = on ? '■ Stop' : '▶ Go from A to B'));
  function plan() {
    run.stop();
    h.off(kind === 'line');
    n.off(kind !== 'wave');
    scene.send({ type: 'trail', mode: 'off' });
    scene.send({ type: 'trail', mode: 'clear' });
    scene.send({ type: 'plan', at: points() });
    scene.send({ type: 'balls', at: [{ ...A, state: 'next', label: 'A' }, { ...B, state: 'next', label: 'B' }] });
    arm.set(ik(A)!.q);
    $('a4-say').innerHTML = `This path is <b>${long().toFixed(0)} cm</b> long.`;
  }
  document.querySelectorAll<HTMLElement>('[data-path]').forEach((b) => (b.onclick = () => {
    document.querySelectorAll('[data-path]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    kind = b.dataset.path!;
    plan();
  }));
  const seen = new Set<string>();
  $('a4-go').onclick = () => {
    if (run.on) { run.stop(); return; }
    plan();
    run(async (signal) => {
      const T = long() / 9 + 0.6;
      scene.send({ type: 'trail', mode: 'on' });
      await during(T, signal, (t) => arm.set(ik(at(smooth(t / T)))!.q));
      seen.add(kind);
      $('a4-say').innerHTML = seen.size === 3 ? '🎉 <b>All three paths!</b> Which one would you use to paint a wall?' : `Done: <b>${long().toFixed(0)} cm</b>. Straight from A to B is 26 cm.`;
      if (seen.size === 3) confetti();
    });
  };
  plan();
}

// ---- 5: pick and place ----
{
  const { scene, arm } = robot('a5', { ...HOME, shoulder_lift: -35, elbow_flex: 25, wrist_flex: 60, gripper: 70 }, { table: true });
  const cube = new Cube((m) => scene.send(m)), REST = { ...arm.q }, tried = new Set<string>();
  arm.onPose = (q) => scene.send({ type: 'pose', role: 'follower', q: cube.arm(q) });
  $('a5-steps').innerHTML = STEPS.map((s) => `<li>${s.replace('gripper', 'fingertips')}</li>`).join('');
  const mark = (k: number) => [...$('a5-steps').children].forEach((li, i) => { li.className = i === k ? 'on' : i < k ? 'did' : ''; });
  const x = slider('a5-x', (v) => `${v} cm`, () => put()), y = slider('a5-y', (v) => `${v} cm`, () => put());
  const run = runner((on) => { x.off(on); y.off(on); $('a5-go').textContent = on ? '■ Stop' : '📦 Pick and place'; });
  function put() {
    cube.put(x.v, y.v);
    mark(-1);
  }
  cube.aim(18, -9);
  put();
  const back = () => { run.stop(); arm.set(REST); put(); };
  $('a5-reset').onclick = back;
  $('a5-go').onclick = () => {
    if (run.on) return back();
    if (cube.good || cube.held) put();
    run(async (signal) => {
      await pickAndPlace(arm, cube, signal, mark);
      mark(STEPS.length);
      if (!cube.good) return;
      tried.add(`${x.v},${y.v}`);
      $('a5-goal').innerHTML = tried.size < 3 ? `✅ Delivered! Now move the cube and try again. Different places: <b>${tried.size} / 3</b>` : '🎉 <b>Three places, three times right.</b> The robot calculated new angles every time.';
      if (tried.size === 3) confetti();
    });
  };
}

// ---- 6: leader and follower ----
{
  const scene = arm3d($('a6'), { arms: 'two' }), START: Pose = { ...HOME, shoulder_lift: -25, elbow_flex: 15, wrist_flex: 20 };
  const ball = fk({ shoulder_pan: 30, shoulder_lift: 0, elbow_flex: 20, wrist_flex: 30 });
  let lead: Pose = { ...START }, done = false;
  const past: { t: number; q: Pose }[] = [{ t: 0, q: lead }], d = slider('a6-d', (v) => (v ? `${v.toFixed(1)} s` : 'none'));
  const show = jointSliders('a6-sliders', MOTORS, lead, (m, v) => { run.stop(); const r = turn(lead, m, v); set({ ...lead, [m]: r.v }); return r; });
  const run = runner();
  scene.send({ type: 'balls', at: [{ ...ball, state: 'next' }] });
  const follower = (q: Pose) => {
    scene.send({ type: 'pose', role: 'follower', q });
    if (done || dist(fk(q), ball) > 2.6) return;
    done = true;
    scene.send({ type: 'balls', at: [{ ...ball, state: 'hit' }] });
    $('a6-goal').innerHTML = '🎉 <b>Touched!</b> Now set the delay to 1.5 s and try to stop exactly at the ball.';
    confetti();
  };
  let timer = 0;
  function later() {
    const t = performance.now() / 1000 - d.v;
    while (past.length > 1 && past[1].t <= t) past.shift();
    follower(past[0].q);
    if (past.length === 1) { clearInterval(timer); timer = 0; }
  }
  function set(q: Pose) {
    lead = q;
    show(q);
    scene.send({ type: 'pose', role: 'leader', q });
    past.push({ t: performance.now() / 1000, q });
    if (!timer) timer = window.setInterval(later, 25);
  }
  scene.send({ type: 'pose', role: 'leader', q: lead });
  scene.send({ type: 'pose', role: 'follower', q: lead });
  $('a6-wave').onclick = () => void run(async (signal) => {
    await during(5, signal, (t) => { const k = Math.min(1, t, 5 - t); set({ ...START, shoulder_pan: 35 * k * Math.sin(t * 1.9), wrist_flex: 20 + 30 * k * Math.sin(t * 5), gripper: 45 + 40 * k * Math.sin(t * 5) }); });
    await sleep(10, signal);
  });
}
