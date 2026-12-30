// The Intermediate guide and its simulations.
import { HOME, MOTOR_INFO, type Motor, type Pose } from '../arm.ts';
import { animate, fit, FONT, pointer } from '../canvas.ts';
import { $, confetti } from '../common.ts';
import { Cube, goTo, pickAndPlace, STEPS } from '../cube.ts';
import { COLOR, equation, FIVE, THETA } from '../equation.ts';
import { feeds } from '../feeds.ts';
import { jog } from '../jog.ts';
import { BODY, fk, ik, ikTilt, type Point } from '../kin.ts';
import { flips } from '../quizzes.ts';
import { sleep, smooth } from '../robot.ts';
import { because, hits, room } from '../safe.ts';
import { during, jointSliders, loop, num, robot, runner, slider, tiles, twoLink, type Two } from './kit.ts';
import { middle, TERMS } from './middle.ts';
import { build } from './page.ts';

build(middle, [
  ['🔓', 'Degree of freedom', 'One independent way to move. Our arm has five, plus the gripper (the “fingertip” from Basic)'],
  ['🎯', 'Forward kinematics', 'Joint angles in, place of the hand out (FK)'],
  ['📐', 'Inverse kinematics', 'Place of the hand in, joint angles out (IK)'],
  ['✈️', 'Roll, pitch, yaw', 'α, β and γ: the three ways to turn an object in space'],
  ['🔄', 'Joint speed ω', 'How many degrees a joint turns per second'],
  ['🎢', 'Speed profile', 'How the speed changes between the start and the end of a movement'],
  ['👀', 'Feedback', 'Measuring the result and correcting the mistake'],
  ['📡', 'Topic', 'A named notice board in ROS 2, where nodes leave messages'],
  ['🟦', 'Pixel', 'One dot of a picture: three numbers for red, green and blue'],
  ['🧠', 'Imitation learning', 'Learning an action from many demonstrations'],
]);
flips(TERMS);

const rad = (d: number) => (d * Math.PI) / 180, deg = (r: number) => (r * 180) / Math.PI;
const INK = '#1f2638', DIM = '#5b6478', GRID = '#dbe3ee', RED = '#be123c', BLUE = '#2563eb', GREEN = '#047857', AMBER = '#b45309';
type G = CanvasRenderingContext2D;
const text = (g: G, t: string, x: number, y: number, color = INK, size = 13, align: CanvasTextAlign = 'left', bold = 700) => { g.fillStyle = color; g.font = `${bold} ${size}px ${FONT}`; g.textAlign = align; g.fillText(t, x, y); };
const line = (g: G, pts: [number, number][], color: string, wide = 2, dash: number[] = []) => { g.strokeStyle = color; g.lineWidth = wide; g.setLineDash(dash); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); g.setLineDash([]); };
const dot = (g: G, x: number, y: number, r: number, color: string) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const box = (g: G, x: number, y: number, w: number, h: number, fill: string, edge = INK) => { g.fillStyle = fill; g.strokeStyle = edge; g.lineWidth = 2.5; g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill(); g.stroke(); };

// ---- the loop of a robot ----
{
  const c = fit('r-loop');
  let angle = 0, rounds = 0, phase = 3, running = false, next = 0, won = false;
  const goal = slider('r-g', (v) => `${num(v, 0)}°`, () => { rounds = 0; });
  const say = (t: string) => ($('r-say').innerHTML = t);
  function part(now: number) { // sensor → controller → motor
    phase = phase >= 2 ? 0 : phase + 1;
    next = now + (running ? 160 : 420);
    if (phase !== 2) return;
    angle += (goal.v - angle) / 4;
    rounds++;
    const e = goal.v - angle;
    if (Math.abs(e) >= 1) return void say(`Round <b>${rounds}</b>: the joint is at ${num(angle)}°, still ${num(Math.abs(e))}° to go.`);
    running = false;
    say(`🎉 Within 1° after <b>${rounds} rounds</b>. At 50 rounds a second, that takes ${num(rounds / 50, 2)} s.`);
    if (!won) { won = true; confetti(); }
  }
  let step = false;
  $('r-step').onclick = () => { running = false; step = true; phase = 3; next = 0; };
  $('r-run').onclick = () => { running = true; next = 0; };
  $('r-reset').onclick = () => { running = step = false; angle = rounds = 0; phase = 3; say('Back at 0°. How many rounds until it is within 1°?'); };
  animate(c, (now) => {
    if ((running || step) && now >= next) { part(now); if (phase === 2) step = false; }
    if (!running && !step && now > next) phase = 3;
    const { g, w, h } = c, bw = w * 0.27, bh = Math.min(74, h * 0.32), y = h * 0.14, e = goal.v - angle;
    g.clearRect(0, 0, w, h);
    const parts: [string, string, string][] = [['👀 Sensor', `θ = ${num(angle)}°`, '#dbeafe'], ['🧠 Controller', `e = ${num(e)}°`, '#ede9fe'], ['⚙️ Motor', `turn ${num(e / 4)}°`, '#dcfce7']];
    parts.forEach(([name, value, color], i) => {
      const x = w * 0.03 + i * (w * 0.335), on = phase === i;
      box(g, x, y, bw, bh, on ? color : '#fff', on ? BLUE : INK);
      text(g, name, x + bw / 2, y + bh * 0.42, INK, w < 420 ? 11.5 : 15, 'center', 800);
      text(g, value, x + bw / 2, y + bh * 0.78, DIM, w < 420 ? 11 : 14, 'center');
      if (i < 2) text(g, '➜', x + bw + w * 0.032, y + bh / 2 + 5, DIM, 17, 'center');
    });
    line(g, [[w * 0.835, y + bh + 4], [w * 0.835, h * 0.72], [w * 0.66, h * 0.72]], GRID, 3);
    line(g, [[w * 0.36, h * 0.72], [w * 0.165, h * 0.72], [w * 0.165, y + bh + 6]], GRID, 3);
    text(g, 'moves', w * 0.75, h * 0.68, DIM, 12.5, 'center');
    text(g, 'is measured', w * 0.25, h * 0.68, DIM, 12.5, 'center');
    const cx = w / 2, cy = h * 0.93, L = h * 0.36, to = (a: number, l: number): [number, number] => [cx + l * Math.sin(rad(a)), cy - l * Math.cos(rad(a))];
    line(g, [[cx, cy], to(goal.v, L)], '#f59e0b', 3, [6, 6]);
    g.lineCap = 'round';
    line(g, [[cx, cy], to(angle, L * 0.95)], INK, 13); line(g, [[cx, cy], to(angle, L * 0.95)], '#ff6a1c', 8);
    dot(g, cx, cy, 9, INK);
  });
}

// ---- 1: degrees of freedom ----
{
  const START: Pose = { ...HOME, shoulder_lift: -28, elbow_flex: 5, wrist_flex: 5 }, SWING: Record<string, [number, number]> = { shoulder_pan: [70, 0.7], shoulder_lift: [22, 1.1], elbow_flex: [24, 1.7], wrist_flex: [45, 2.3], wrist_roll: [90, 1.3] };
  const { scene, arm } = robot('m1', START, { close: 1.75 }), free = new Set<Motor>(['shoulder_pan']);
  let won = false;
  $('m1-joints').innerHTML = FIVE.map((m) => `<button class="pill" data-m="${m}"></button>`).join('');
  const buttons = [...$('m1-joints').querySelectorAll('button')];
  function show() {
    buttons.forEach((b) => { const m = b.dataset.m as Motor, on = free.has(m); b.textContent = `${on ? '🔓' : '🔒'} ${THETA[m]}`; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    const points: Point[] = [], range = (m: Motor): [number, number] => (m === 'shoulder_lift' ? [-90, 80] : m === 'elbow_flex' ? [-90, 90] : MOTOR_INFO[m].range);
    for (let i = 0; i < 9000 && points.length < 2600; i++) {
      const q = { ...START };
      for (const m of free) { const [a, b] = range(m); q[m] = a + (b - a) * Math.random(); }
      if (room(q).left >= 0) points.push(fk(q));
    }
    scene.send({ type: 'cloud', at: points });
    arm.set(START);
    const lifts = (['shoulder_lift', 'elbow_flex', 'wrist_flex'] as const).filter((m) => free.has(m)).length, base = free.has('shoulder_pan'), twist = free.has('wrist_roll');
    const size = Math.min(2, lifts) + (base ? 1 : 0), changes = [base || lifts ? 'x' : '', base ? 'y' : '', lifts ? 'z' : '', twist ? 'α' : '', lifts ? 'β' : '', base ? 'γ' : ''].filter(Boolean);
    tiles('m1-out', [['Unlocked joints (DOF)', String(free.size)], ['The tip can reach', ['one point', 'a curve', 'a surface', 'a whole space'][size]], ['What can change', changes.join(' ') || 'nothing']]);
    $('m1-goal').innerHTML = size === 3 ? '🎉 <b>A whole space.</b> Every dot is a place the tip can go. Each further joint adds new <b>directions</b> there.'
      : lifts === 3 ? '🤔 Three joints and still only a flat surface! Shoulder, elbow and wrist all bend in the <b>same plane</b>. Which joint takes you out of it?'
        : free.size === 1 && twist ? '🤔 The twist turns the hand around itself. The place stays, only α changes.' : '🎯 Challenge: unlock joints until the dots fill a <b>whole space</b>.';
    if (size === 3 && !won) { won = true; confetti(); }
  }
  buttons.forEach((b) => (b.onclick = () => { const m = b.dataset.m as Motor; if (!free.delete(m)) free.add(m); show(); }));
  show();
  loop('m1', (t) => arm.set(Object.fromEntries(FIVE.map((m) => [m, START[m] + (free.has(m) ? SWING[m][0] * Math.sin(SWING[m][1] * t) : 0)]))));
}

// ---- 2: forward kinematics ----
{
  const START: Pose = { ...HOME, shoulder_pan: -20, shoulder_lift: -20, elbow_flex: 25, wrist_flex: 30 }, { scene, arm } = robot('m2', START, { colors: true });
  let won = false, by: Motor | null = null;
  const maths = equation($('m2-math')), run = runner((on) => { $('m2-show').textContent = on ? '■ Stop' : '▶ Show me'; });
  const show = jointSliders('m2-sliders', FIVE, arm.q, (m, v) => { run.stop(); by = m; const r = arm.slide(m, v); by = null; return r; }, (m) => THETA[m], (m) => COLOR[m]);
  arm.onPose = (q) => {
    scene.send({ type: 'pose', role: 'follower', q });
    show(q);
    const v = maths(q, by);
    tiles('m2-out', [['x · forward', `${num(v.x)} cm`], ['y · left', `${num(v.y)} cm`], ['z · up', `${num(v.z)} cm`], ['α · roll', `${num(v.alpha, 0)}°`], ['β · pitch', `${num(v.beta, 0)}°`], ['γ · yaw', `${num(v.gamma, 0)}°`]]);
    if (!won && !run.on && Math.abs(v.beta) <= 1 && Math.abs(v.z - 25) < 0.6) { won = true; confetti(); $('m2-goal').innerHTML = '🎉 <b>Level hand, 25 cm up.</b> That took some trying. In stage 3 the maths finds it at once.'; }
  };
  arm.onPose(arm.q);
  // one joint after the other, slowly enough to read along
  const STEPS: [Motor, number, string][] = [
    ['wrist_roll', 60, 'The <b>twist</b> only turns the hand around itself. Only α changes.'],
    ['shoulder_pan', 30, 'The <b>base</b> turns the whole arm. γ, x and y change. The side view (r, z) stays the same.'],
    ['wrist_flex', 60, 'The <b>wrist</b> moves only the last arrow. Look at the third part of r and z.'],
    ['elbow_flex', -10, 'The <b>elbow</b> moves the last two arrows.'],
    ['shoulder_lift', 5, 'The <b>shoulder</b> moves all three arrows, so the tip goes a long way.'],
  ];
  $('m2-show').onclick = () => {
    if (run.on) return run.stop();
    arm.set(START);
    void run(async (signal) => {
      for (const [m, to, words] of STEPS) {
        $('m2-say').innerHTML = `👀 ${words}`;
        const from = arm.q[m];
        await during(2.4, signal, (t) => { by = m; arm.set({ [m]: from + (to - from) * smooth(t / 2.4) }); by = null; });
        await sleep(3200, signal);
      }
      $('m2-say').innerHTML = '👍 Now you. Move one slider and say first what will change.';
    });
  };
}

// ---- 3: inverse kinematics ----
{
  const { scene, arm } = robot('m3', HOME), c = fit('m3-tri', () => requestAnimationFrame(() => tri()));
  let won = false, tri = () => {};
  const run = runner();
  $('m3-sliders').innerHTML = ([['x', 'x · forward', 8, 40, 22, ' cm'], ['y', 'y · left', -30, 30, 8, ' cm'], ['z', 'z · up', 2, 40, 12, ' cm'], ['b', 'β · pitch', -30, 90, 45, '°']] as const).map(([k, name, lo, hi, v]) => `<label>${name}<span id="m3-${k}v"></span><input type="range" id="m3-${k}" min="${lo}" max="${hi}" value="${v}"></label>`).join('');
  const S = Object.fromEntries(['x', 'y', 'z', 'b'].map((k) => [k, slider(`m3-${k}`, (v) => `${num(v, 0)}${k === 'b' ? '°' : ' cm'}`, () => solve())]));
  function solve() {
    const { r0, z0, L1, L2, L3, a1, a2, a3 } = BODY, p = { x: S.x.v, y: S.y.v, z: S.z.v }, beta = S.b.v, r = Math.hypot(p.x, p.y), hand = rad(beta + a3);
    const u = r - r0 - L3 * Math.sin(hand), v = p.z - z0 - L3 * Math.cos(hand), d = Math.hypot(u, v), cos = (d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), t1 = -deg(Math.atan2(p.y, p.x));
    const out = [`θ₁ = −atan2(${num(p.y, 0)}, ${num(p.x, 0)}) = ${num(t1)}°`, `r = √(${num(p.x, 0)}² + ${num(p.y, 0)}²) = ${num(r)} cm`, `wrist: u = ${num(u)}, v = ${num(v)}  →  d = ${num(d)} cm`, `cos ε = (${num(d * d, 0)} − ${num(L1 * L1, 0)} − ${num(L2 * L2, 0)}) / ${num(2 * L1 * L2, 0)} = ${num(cos, 3)}`];
    const exists = Math.abs(cos) <= 1, found = ikTilt(p, beta), near = found && room({ ...arm.q, ...found }), q = near && near.left >= 0 ? found : null;
    let elbow: Two | null = null;
    if (!exists) out.push(`<span class="bad">${cos > 1 ? 'Bigger than 1: too far away. No triangle, no answer.' : 'Smaller than −1: too close. No triangle, no answer.'}</span>`);
    else {
      const e = Math.acos(cos), up = Math.atan2(u, v) - Math.atan2(L2 * Math.sin(e), L1 + L2 * Math.cos(e)), t2 = deg(up) - a1, t3 = deg(up + e) - a2 - t2, t4 = beta - t2 - t3;
      elbow = [r0 + L1 * Math.sin(up), z0 + L1 * Math.cos(up)];
      out.push(`ε = ${num(deg(e))}°`, `θ₂ = ${num(t2)}°   θ₃ = ${num(t3)}°   θ₄ = ${num(t4)}°`);
      if (!q) out.push(`<span class="bad">The maths has an answer, but ${near ? because(near.near) : 'one joint can’t turn that far'}.</span>`);
    }
    $('m3-math').innerHTML = out.join('<br>');
    scene.send({ type: 'balls', at: [{ ...p, state: q ? 'hit' : 'miss' }] });
    if (q) run(async (signal) => {
      const go = async (to: Partial<Pose>, T: number) => { const from = { ...arm.q }; await during(T, signal, (t) => arm.set(Object.fromEntries((Object.keys(to) as Motor[]).map((m) => [m, from[m] + (to[m]! - from[m]) * smooth(t / T)])))); };
      if (hits(arm.q, q)) await go({ shoulder_lift: -20, elbow_flex: 0, wrist_flex: 0 }, 0.35); // something is in the way: lift the arm first
      await go(q, 0.35);
    });
    if (cos > 1 && !won) { won = true; confetti(); $('m3-goal').innerHTML = '🎉 <b>Too far!</b> The two arm parts can’t reach the wrist point any more. Now change only β. Can you rescue it?'; }
    tri = () => {
      const { g, w, h } = c, k = Math.min(w / 46, h / 46), X = (a: number) => 14 + a * k, Y = (b: number) => h - 16 - b * k, wr: Two = [r0 + u, z0 + v];
      g.clearRect(0, 0, w, h);
      line(g, [[0, Y(0)], [w, Y(0)]], '#cbd5e1', 3);
      text(g, 'side view', w - 10, 18, DIM, 12, 'right');
      const P = (t: Two): [number, number] => [X(t[0]), Y(t[1])], sh: Two = [r0, z0];
      line(g, [[X(r0), Y(0)], P(sh)], '#94a3b8', 7);
      g.lineCap = 'round';
      if (elbow) {
        g.fillStyle = '#8b5cf622'; g.beginPath(); g.moveTo(...P(sh)); g.lineTo(...P(elbow)); g.lineTo(...P(wr)); g.fill();
        line(g, [P(sh), P(elbow)], BLUE, 5); line(g, [P(elbow), P(wr)], GREEN, 5);
        const mid = (a: Two, b: Two): [number, number] => [(X(a[0]) + X(b[0])) / 2, (Y(a[1]) + Y(b[1])) / 2], [ax, ay] = mid(sh, elbow), [bx, by] = mid(elbow, wr);
        text(g, 'L₁', ax - 20, ay, BLUE, 14); text(g, 'L₂', bx + 4, by - 9, GREEN, 14);
      } else for (const [at, L, color] of [[sh, L1, BLUE], [wr, L2, GREEN]] as const) { g.strokeStyle = color; g.lineWidth = 2; g.setLineDash([5, 5]); g.beginPath(); g.arc(...P(at as Two), L * k, 0, 7); g.stroke(); g.setLineDash([]); }
      line(g, [P(sh), P(wr)], '#8b5cf6', 2.5, [5, 5]);
      text(g, 'd', (X(r0) + X(wr[0])) / 2 + 2, (Y(z0) + Y(wr[1])) / 2 + 18, '#6d28d9', 14);
      line(g, [P(wr), P([r, p.z])], '#ff6a1c', 5);
      for (const [t, color] of [[sh, INK], [wr, INK], ...(elbow ? [[elbow, INK]] : []), [[r, p.z], '#ff6a1c']] as [Two, string][]) dot(g, ...P(t), 6, color);
      if (!elbow) text(g, 'the circles don’t meet', w / 2, h - 26, RED, 13, 'center');
    };
    tri();
  }
  solve();
}

// ---- 4: pick and place by numbers ----
{
  const REST: Pose = { ...HOME, shoulder_lift: -35, elbow_flex: 25, wrist_flex: 60, gripper: 70 }, { scene, arm } = robot('m4', REST, { table: true }), cube = new Cube((m) => scene.send(m));
  arm.onPose = (q) => scene.send({ type: 'pose', role: 'follower', q: cube.arm(q) });
  $('m4-sliders').innerHTML = ([['ox', '📦 Object x', 14, 24, 20], ['oy', '📦 Object y', -14, 14, 8], ['tx', '🎯 Target x', 14, 24, 18], ['ty', '🎯 Target y', -14, 14, -9]] as const).map(([k, n, lo, hi, v]) => `<label>${n}<span id="m4-${k}v"></span><input type="range" id="m4-${k}" min="${lo}" max="${hi}" step="0.5" value="${v}"></label>`).join('');
  const S = Object.fromEntries(['ox', 'oy', 'tx', 'ty'].map((k) => [k, slider(`m4-${k}`, (v) => `${num(v)} cm`, () => put())]));
  const run = runner((on) => { Object.values(S).forEach((s) => s.off(on)); $('m4-go').textContent = on ? '■ Stop' : '📦 Do it'; }), go = $<HTMLButtonElement>('m4-go');
  function put() {
    const [ox, oy, tx, ty] = [S.ox.v, S.oy.v, S.tx.v, S.ty.v], near = Math.hypot(ox - tx, oy - ty) < 5;
    cube.put(ox, oy);
    cube.aim(tx, ty);
    const rows = ([['Above object', ox, oy, 10], ['At object', ox, oy, 1.4], ['Above target', tx, ty, 10], ['At target', tx, ty, 1.6]] as const).map(([name, x, y, z]) => {
      const r = Math.hypot(x, y), k = 1 - 1.6 / r, a = ik({ x: x * k, y: y * k, z }, 90)!;
      return `<tr><td>${name}</td><td>${num(r)}</td>${[a.q.shoulder_pan, a.q.shoulder_lift, a.q.elbow_flex, a.q.wrist_flex, a.tilt].map((v, i) => `<td>${num(v, i === 4 ? 0 : 1)}°</td>`).join('')}</tr>`;
    });
    $('m4-table').innerHTML = `<tr><th>Pose</th><th>r (cm)</th><th>θ₁</th><th>θ₂</th><th>θ₃</th><th>θ₄</th><th>β</th></tr>${rows.join('')}`;
    go.disabled = near;
    $('m4-say').textContent = near ? 'The object is already at the target. Move one of them.' : `r = √(${num(ox)}² + ${num(oy)}²) = ${num(Math.hypot(ox, oy))} cm`;
  }
  put();
  const back = () => { run.stop(); arm.set(REST); put(); };
  $('m4-reset').onclick = back;
  go.onclick = () => {
    if (run.on) return back();
    if (cube.good || cube.held) put();
    run(async (signal) => { await pickAndPlace(arm, cube, signal, (i) => ($('m4-say').textContent = `${i + 1}. ${STEPS[i]}`)); if (cube.good) { $('m4-say').innerHTML = '🎉 <b>Delivered</b>, with nothing but your numbers.'; confetti(); } });
  };
}

// ---- 5: velocity and acceleration ----
{
  const Y0 = 12, LONG = 24, X = 22, Z = 15, D = 0.1, c = fit('m5');
  let t = 0, t0: number | null = null, photo = false, won = false;
  const P = () => { // the speed plan
    const v = V.v, a = A.v; let up = v / a, s = (a * up * up) / 2, top = v;
    if (2 * s > LONG) { top = Math.sqrt(a * LONG); up = top / a; s = LONG / 2; }
    return { a, up, s, top, drive: (LONG - 2 * s) / top, T: 2 * up + (LONG - 2 * s) / top };
  };
  const V = slider('m5-v', (v) => `${v} cm/s`, () => changed()), A = slider('m5-a', (v) => `${v} cm/s²`, () => changed());
  const way = (p: ReturnType<typeof P>, x: number) => { x = Math.max(0, Math.min(p.T, x)); return x < p.up ? (p.a * x * x) / 2 : x < p.up + p.drive ? p.s + p.top * (x - p.up) : LONG - (p.a * (p.T - x) ** 2) / 2; };
  const speed = (p: ReturnType<typeof P>, x: number) => Math.max(0, x < p.up ? p.a * x : x < p.up + p.drive ? p.top : p.a * (p.T - x));
  const pose = (p: ReturnType<typeof P>, x: number) => ik({ x: X, y: Y0 - way(p, x), z: Z }, 40)!.q;
  const JOINTS = ['shoulder_pan', 'shoulder_lift', 'elbow_flex', 'wrist_flex'] as const, tile: Record<string, string> = { shoulder_pan: 'ω₁ base', shoulder_lift: 'ω₂ shoulder', elbow_flex: 'ω₃ elbow', wrist_flex: 'ω₄ wrist' };
  $('m5-w').classList.add('four');
  function numbers() {
    const p = P(), d = photo ? D : 0.02, from = photo ? t : t - d / 2, a = pose(p, from), b = pose(p, from + d);
    tiles('m5-w', JOINTS.map((m) => [tile[m], `${num((b[m] - a[m]) / d)}°/s`]));
    const rows = [`speeding up: t = ${V.v} / ${A.v} = ${num(V.v / A.v, 2)} s,  s = ${num((V.v * V.v) / A.v / 2)} cm`, p.top < V.v ? `<span class="bad">The line is too short: only ${num(p.top)} cm/s reached</span>` : `whole trip: ${num(p.T, 2)} s`];
    if (photo) rows.push(`📸 1: θ₁ = ${num(a.shoulder_pan, 2)}°   📸 2, ${D} s later: θ₁ = ${num(b.shoulder_pan, 2)}°`, `ω₁ = (${num(b.shoulder_pan, 2)} − ${num(a.shoulder_pan, 2)}) / ${D} = ${num((b.shoulder_pan - a.shoulder_pan) / D)}°/s`);
    $('m5-math').innerHTML = rows.join('<br>');
  }
  function changed() {
    t0 = null; t = 0; photo = false;
    const p = P();
    numbers();
    if (p.top < V.v && !won) { won = true; confetti(); $('m5-goal').innerHTML = '🎉 <b>Found it.</b> It must brake before it is at full speed. The rule: this happens when v² is bigger than a · 24 cm.'; }
  }
  $('m5-go').onclick = () => { photo = false; t = 0; t0 = performance.now(); };
  $('m5-photo').onclick = () => { const p = P(); t0 = null; if (t <= 0.02 || t >= p.T - D) t = p.up + p.drive * 0.3; photo = true; numbers(); };
  changed();
  animate(c, (now) => {
    const p = P(), { g, w, h } = c, half = w * 0.47;
    if (t0 !== null) { t = (now - t0) / 1000; if (t >= p.T) { t = p.T; t0 = null; } numbers(); }
    g.clearRect(0, 0, w, h);
    // from above: x goes up in the picture, y to the left
    const k = Math.min(half / 30, (h - 50) / 30), at = (x: number, y: number): [number, number] => [half / 2 - y * k, h - 28 - x * k];
    text(g, 'from above', 10, 18, DIM, 12);
    line(g, [at(X, Y0), at(X, Y0 - LONG)], '#94a3b8', 2, [5, 5]);
    text(g, 'A', at(X, Y0)[0], at(X, Y0)[1] - 11, INK, 13, 'center'); text(g, 'B', at(X, Y0 - LONG)[0], at(X, Y0 - LONG)[1] - 11, INK, 13, 'center');
    const arm = (time: number, alpha: number) => { const y = Y0 - way(p, time); g.globalAlpha = alpha; g.lineCap = 'round'; line(g, [at(0, 0), at(X, y)], INK, 13); line(g, [at(0, 0), at(X, y)], '#e9e0cf', 8); dot(g, ...at(X, y), 7, '#ff6a1c'); g.globalAlpha = 1; };
    line(g, [at(X, Y0), at(X, Y0 - way(p, t))], '#ff6a1c', 4);
    arm(t, 1);
    if (photo) arm(t + D, 0.45);
    dot(g, ...at(0, 0), 11, INK);
    // speed against time
    const L = half + 44, R = w - 12, T0 = 30, B = h - 36, sx = (x: number) => L + ((R - L) * x) / p.T, most = Math.max(5, Math.ceil(V.v / 5) * 5), sy = (v: number) => B - ((B - T0) * v) / most;
    for (const v of [0, most / 2, most]) { line(g, [[L, sy(v)], [R, sy(v)]], GRID, 1); text(g, String(v), L - 7, sy(v) + 4, DIM, 11.5, 'right', 600); }
    text(g, 'speed of the tip (cm/s)', L, 18, DIM, 12);
    text(g, `${num(p.T, 1)} s`, R, h - 14, DIM, 11.5, 'right', 600); text(g, '0', L, h - 14, DIM, 11.5, 'center', 600); text(g, 'time', (L + R) / 2, h - 14, DIM, 11.5, 'center', 600);
    if (p.top < V.v) line(g, [[L, sy(V.v)], [R, sy(V.v)]], RED, 1.5, [4, 4]);
    line(g, [[sx(0), sy(0)], [sx(p.up), sy(p.top)], [sx(p.up + p.drive), sy(p.top)], [sx(p.T), sy(0)]], BLUE, 2.5);
    dot(g, sx(t), sy(speed(p, t)), 5.5, '#ff6a1c');
    if (photo) dot(g, sx(t + D), sy(speed(p, t + D)), 4.5, '#fdba74');
  });
}

// ---- 6: three glasses of milk ----
{
  // the way, speed and acceleration of each profile, for a trip of length 1 in time 1
  const LANES = [
    { name: 'Constant', c: RED, dash: [7, 5], s: (x: number) => x, v: (x: number) => (x > 0 && x < 1 ? 1 : 0), a: () => 0 },
    { name: 'Ramp', c: AMBER, dash: [2, 4], s: (x: number) => (x < 0.25 ? (x * x * 8) / 3 : x > 0.75 ? 1 - ((1 - x) ** 2 * 8) / 3 : 1 / 6 + ((x - 0.25) * 4) / 3), v: (x: number) => (x <= 0 || x >= 1 ? 0 : x < 0.25 ? (x * 16) / 3 : x > 0.75 ? ((1 - x) * 16) / 3 : 4 / 3), a: (x: number) => (x <= 0 || x >= 1 ? 0 : x < 0.25 ? 16 / 3 : x > 0.75 ? -16 / 3 : 0) },
    { name: 'Smooth', c: GREEN, dash: [], s: smooth, v: (x: number) => (x <= 0 || x >= 1 ? 0 : 30 * x * x * (1 - x) ** 2), a: (x: number) => (x <= 0 || x >= 1 ? 0 : 60 * x - 180 * x * x + 120 * x ** 3) },
  ];
  const WAY = 60, W = 12, TILT = 10; // cm; the milk swings about twice a second and spills when it tilts more than 10°
  const c = fit('m6'), G = fit('m6-graph', () => requestAnimationFrame(graph)), T = slider('m6-t', (v) => `${v.toFixed(1)} s`, () => { t0 = null; milk = LANES.map(() => ({ x: 0, v: 0, was: 0, lost: 0, worst: 0 })); requestAnimationFrame(graph); });
  let t0: number | null = null, before = 0, kind = 1, milk = LANES.map(() => ({ x: 0, v: 0, was: 0, lost: 0, worst: 0 })), drops: { x: number; y: number; vx: number; vy: number }[] = [];
  document.querySelectorAll<HTMLElement>('[data-graph]').forEach((b) => (b.onclick = () => { kind = Number(b.dataset.graph); document.querySelectorAll('[data-graph]').forEach((x) => x.classList.toggle('on', x === b)); graph(); }));
  const score = (end = false) => ($('m6-score').textContent = `Spilled: ${LANES.map((l, i) => `${l.name} ${milk[i].lost ? '💦' : end ? '✅' : '–'}`).join(' · ')}`);
  score();
  function graph() {
    const { g, w, h } = G, L = 46, R = w - 14, B = h - 26, top = 34, lo = kind === 2 ? -6 : 0, hi = [1, 2, 6][kind], x = (s: number) => L + (R - L) * s, y = (v: number) => B - ((B - top) * (v - lo)) / (hi - lo), unit = [WAY, WAY / T.v, WAY / T.v ** 2][kind];
    g.clearRect(0, 0, w, h);
    for (const v of kind === 2 ? [-6, 0, 6] : [0, hi / 2, hi]) { line(g, [[L, y(v)], [R, y(v)]], GRID, 1); text(g, num(v * unit, 0), L - 7, y(v) + 4, DIM, 11.5, 'right', 600); }
    text(g, ['way (cm)', 'speed (cm/s)', 'acceleration (cm/s²)'][kind], L, h - 8, DIM, 11.5, 'left', 600); text(g, `time: ${T.v.toFixed(1)} s`, R, h - 8, DIM, 11.5, 'right', 600);
    let at = L;
    LANES.forEach((lane) => {
      line(g, [[at, 15], [at + 24, 15]], lane.c, 3, lane.dash); text(g, lane.name, at + 30, 19, INK, 12.5); at += 48 + g.measureText(lane.name).width;
      const f = [lane.s, lane.v, lane.a][kind], pts: [number, number][] = [[x(0), y(0)]];
      for (let i = 0; i <= 200; i++) pts.push([x(i / 200), y(f(Math.max(0.0001, Math.min(0.9999, i / 200))))]);
      if (kind) pts.push([x(1), y(0)]);
      line(g, pts, lane.c, 2.5, lane.dash);
    });
    if (kind === 2) for (const s of [0, 1]) { const d = s ? -1 : 1; line(g, [[x(s), y(0)], [x(s), y(6 * d)]], RED, 3, [7, 5]); text(g, 'endless!', x(s) + (s ? -6 : 6), y(5.6 * d) + (s ? 4 : 4), RED, 11.5, s ? 'right' : 'left'); }
  }
  animate(c, (now) => {
    const { g, w, h } = c, x0 = 14, x1 = w - 40, run = x1 - x0 - 44, lane = h / 3, Q = T.v, t = t0 === null ? 0 : (now - t0) / 1000, steps = Math.min(4000, Math.round((t - before) * 1000));
    g.clearRect(0, 0, w, h);
    LANES.forEach((l, i) => {
      const m = milk[i], ground = (i + 1) * lane - 12, x = x0 + 22 + run * l.s(Math.min(1, t / Q));
      if (t0 !== null) for (let k = 1; k <= steps; k++) { // 1000 steps a second, however fast the screen is: the milk swings against the acceleration of its glass
        const v = (WAY / Q) * l.v((before + k / 1000) / Q), h = 0.001;
        m.v += -(v - m.was) - (W * W * m.x + 1.6 * m.v) * h;
        m.was = v;
        m.x += m.v * h;
        const tilt = deg(Math.atan((m.x * W * W) / 981));
        m.worst = Math.max(m.worst, Math.abs(tilt));
        if (Math.abs(tilt) > TILT && drops.length < 90 && Math.random() < 0.015) { m.lost++; drops.push({ x: x + Math.sign(tilt) * 13, y: ground - 40, vx: Math.sign(tilt) * (1 + Math.random() * 2), vy: -1 - Math.random() * 2 }); }
        else if (Math.abs(tilt) > TILT) m.lost = Math.max(1, m.lost);
      }
      line(g, [[x0, ground + 6], [x1, ground + 6]], GRID, 5);
      text(g, l.name, x0, ground - lane + 28, l.c, 13, 'left', 800); text(g, '🏁', x1 + 2, ground + 6, INK, 18);
      const tilt = Math.atan((m.x * W * W) / 981) * 1.6;
      g.fillStyle = '#ff6a1c'; g.fillRect(x - 22, ground - 4, 44, 8);
      g.save(); g.beginPath(); g.moveTo(x - 14, ground - 46); g.lineTo(x + 14, ground - 46); g.lineTo(x + 11, ground - 5); g.lineTo(x - 11, ground - 5); g.closePath(); g.fillStyle = '#e0f2fe'; g.fill(); g.clip();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - 16, ground - 36 - 16 * Math.tan(-tilt)); g.lineTo(x + 16, ground - 36 - 16 * Math.tan(tilt)); g.lineTo(x + 16, ground); g.lineTo(x - 16, ground); g.fill(); g.restore();
      line(g, [[x - 14, ground - 46], [x - 11, ground - 5], [x + 11, ground - 5], [x + 14, ground - 46]], INK, 2.5);
    });
    before = t0 === null ? 0 : before + steps / 1000;
    for (const d of drops) { d.vy += 0.4; d.x += d.vx; d.y += d.vy; dot(g, d.x, d.y, 3, '#7dd3fc'); }
    drops = drops.filter((d) => d.y < h);
    if (t0 === null) return;
    score();
    if (t < Q + 1.2) return;
    t0 = null;
    score(true);
    const ok = LANES.filter((_, i) => !milk[i].lost).map((l) => l.name);
    $('m6-score').textContent += ok.length === 3 ? ' Nobody spilled. Try less time!' : ok.length === 1 ? ` Only ${ok[0]} kept its milk!` : ok.length ? '' : ' Too fast for everybody!';
  });
  $('m6-go').onclick = () => { milk = LANES.map(() => ({ x: 0, v: 0, was: 0, lost: 0, worst: 0 })); drops = []; before = 0; t0 = performance.now(); };
}

// ---- 7: open loop and closed loop ----
{
  const c = fit('m7'), K = slider('m7-k', (v) => v.toFixed(1)), WEAK = slider('m7-w', (v) => `${v}%`), GOAL = 60, SPAN = 12, LATE = 0.15;
  const fresh = () => [0, 1].map(() => ({ a: 0, log: [[0, 0]] as Two[] }));
  let arms = fresh(), t = 0, on = false, before = 0, shaken = false;
  const say = (h: string) => ($('m7-goal').innerHTML = h);
  $('m7-go').onclick = () => { arms = fresh(); t = 0; on = true; };
  $('m7-push').onclick = () => {
    if (!on) { arms = fresh().map(() => ({ a: GOAL, log: [[0, GOAL]] as Two[] })); t = 0; on = true; opened = true; }
    arms.forEach((a) => { a.a -= 25; });
    say('👊 Both were pushed back 25°. The closed loop notices the mistake. The open loop never looks.');
  };
  let opened = false; // the open loop has already sent its command
  $('m7-go').addEventListener('click', () => (opened = false));
  const step = (dt: number) => {
    t += dt;
    const [o, k] = arms, lost = 1 - WEAK.v / 100;
    if (!opened && t < 3) o.a += (GOAL / 3) * lost * dt; // "20° a second for 3 seconds"
    const seen = [...k.log].reverse().find(([when]) => when <= t - LATE) ?? k.log[0]; // a measurement is always a little old
    k.a += Math.max(-150, Math.min(150, K.v * (GOAL - seen[1]))) * lost * dt;
    arms.forEach((a) => { a.a = Math.max(-40, Math.min(150, a.a)); a.log.push([t, a.a]); while (a.log.length > 2 && a.log[1][0] < t - SPAN) a.log.shift(); });
    const late = k.log.filter(([when]) => when > t - 1.2 && when > 2.5).map(([, v]) => v);
    if (!shaken && t > 4 && Math.max(...late) - Math.min(...late) > 14 && K.v > 6) { shaken = true; confetti(); say(`🎉 With <b>K = ${K.v.toFixed(1)}</b> it never settles. Each measurement is ${LATE} s old, so a strong correction comes too late and goes too far.`); }
  };
  animate(c, (now) => {
    const dt = Math.min(0.1, (now - before) / 1000), { g, w, h } = c, half = w * 0.42;
    before = now;
    if (on) for (let i = 0; i < 5; i++) step(dt / 5);
    g.clearRect(0, 0, w, h);
    arms.forEach((a, i) => {
      const cx = half * 0.3, cy = (i + 1) * (h / 2) - 22, L = Math.min(h * 0.33, half * 0.6), to = (d: number): [number, number] => [cx + L * Math.sin(rad(d)), cy - L * Math.cos(rad(d))], color = i ? GREEN : RED;
      line(g, [[cx, cy], to(GOAL)], '#f59e0b', 2.5, [5, 5]);
      g.lineCap = 'round'; line(g, [[cx, cy], to(a.a)], INK, 13); line(g, [[cx, cy], to(a.a)], i ? '#34d399' : '#fb7185', 8); dot(g, cx, cy, 8, INK);
      text(g, i ? '👀 Closed loop' : '🙈 Open loop', 8, i * (h / 2) + 18, color, 13, 'left', 800);
      text(g, `${num(a.a, 0)}°`, half - 6, cy + 4, INK, 15, 'right', 800);
    });
    const L = half + 38, R = w - 10, T = 30, B = h - 28, from = Math.max(0, t - SPAN), X = (v: number) => L + ((R - L) * (v - from)) / SPAN, Y = (v: number) => B - ((B - T) * Math.max(0, Math.min(110, v))) / 110;
    for (const v of [0, 30, 60, 90]) { line(g, [[L, Y(v)], [R, Y(v)]], GRID, 1); text(g, `${v}°`, L - 6, Y(v) + 4, DIM, 11.5, 'right', 600); }
    line(g, [[L, Y(GOAL)], [R, Y(GOAL)]], '#f59e0b', 2, [5, 5]); text(g, 'goal', R, Y(GOAL) - 6, AMBER, 12, 'right');
    text(g, 'angle', L, 18, DIM, 12); text(g, 'time →', (L + R) / 2, h - 8, DIM, 12, 'center');
    arms.forEach((a, i) => line(g, a.log.map(([x, v]) => [X(x), Y(v)]), i ? GREEN : RED, 2.5, i ? [] : [7, 4]));
  });
}

// ---- 8: nodes and messages ----
{
  type Msg = { from: string; to: string; label: string; at: number; color: string };
  const c = fit('m8'), NODES: Record<string, [string, string, number, number]> = { cam: ['📷', 'camera node', 0.16, 0.24], brain: ['🧠', 'brain node', 0.5, 0.76], arm: ['🦾', 'arm node', 0.84, 0.24], log: ['🖥️', 'screen node', 0.5, 0.16] };
  let kind = 'topic', off = false, msgs: Msg[] = [], got: Record<string, number> = {};
  const say = (t: string) => { $("m8-say").innerHTML = t; }, ABOUT: Record<string, string> = {
    topic: '📌 <b>Topic</b>: the camera node publishes a picture on <code>/image</code>. Press Send. Who gets it?',
    service: '❓ <b>Service</b>: the brain node asks one question and waits for one answer. Press Send.',
    action: '🏃 <b>Action</b>: the brain node gives the arm node a long job and gets progress reports. Press Send.',
  };
  say(ABOUT.topic);
  document.querySelectorAll<HTMLElement>('[data-talk]').forEach((b) => (b.onclick = () => { kind = b.dataset.talk!; msgs = []; run.stop(); document.querySelectorAll('[data-talk]').forEach((x) => x.classList.toggle('on', x === b)); say(ABOUT[kind]); }));
  $('m8-kill').onclick = () => { off = !off; run.stop(); msgs = []; $('m8-kill').textContent = off ? '🔌 Switch the brain node on' : '🔌 Switch the brain node off'; say(off ? '🔌 The brain node is off. Send again: which parts still work?' : 'The brain node is back. It just reads the topic again.'); };
  const FLY = 1000, run = runner((on) => (($('m8-send') as HTMLButtonElement).disabled = on));
  const fly = async (signal: AbortSignal, ...list: Omit<Msg, 'at'>[]) => { msgs.push(...list.map((m) => ({ ...m, at: performance.now() }))); await sleep(FLY, signal); list.forEach((m) => (got[m.to] = performance.now())); };
  $('m8-send').onclick = () => void run(async (signal) => {
    msgs = [];
    const m = (from: string, to: string, label: string, color = BLUE) => ({ from, to, label, color });
    if (kind === 'topic') {
      say('📌 The camera publishes on <code>/image</code>. It doesn’t know who reads it.');
      await fly(signal, m('cam', 'log', '/image'), ...(off ? [] : [m('cam', 'brain', '/image')]));
      if (off) return say('🖥️ The screen still gets the picture. Only the arm waits, because nobody tells it what to do. <b>One broken node doesn’t stop the others.</b>');
      say('🧠 The brain has read it and publishes a goal on <code>/joint_goal</code>.');
      await fly(signal, m('brain', 'arm', '/joint_goal', GREEN));
      say('✅ One picture, <b>two readers</b>. The arm moves, and it never heard of the camera.');
    } else if (off) say('🔌 Nobody asks, so nothing happens. A service and an action need both sides to be awake.');
    else if (kind === 'service') {
      await fly(signal, m('brain', 'arm', 'gripper closed?'));
      say('🦾 The arm node looks and answers.');
      await fly(signal, m('arm', 'brain', 'yes!', GREEN));
      say('✅ One question, <b>one answer</b>. Good for quick things.');
    } else {
      await fly(signal, m('brain', 'arm', 'go to A'));
      for (const p of ['30%', '70%']) { say(`🦾 “I’m on my way: ${p}.” The brain could still cancel.`); await fly(signal, m('arm', 'brain', p, AMBER)); }
      await fly(signal, m('arm', 'brain', 'done!', GREEN));
      say('✅ A goal, <b>progress reports</b> and a result. Good for long jobs.');
    }
  });
  animate(c, (now) => {
    const { g, w, h } = c, at = (n: string): [number, number] => [NODES[n][2] * w, NODES[n][3] * h], small = w < 460;
    g.clearRect(0, 0, w, h);
    const wires: [string, string, string][] = kind === 'topic' ? [['cam', 'log', '/image'], ['cam', 'brain', '/image'], ['brain', 'arm', '/joint_goal']] : [['brain', 'arm', kind]];
    for (const [a, b, name] of wires) { const [p, q] = [at(a), at(b)]; line(g, [p, q], off && (a === 'brain' || b === 'brain') ? '#e2e8f0' : '#94a3b8', 3, [6, 6]); if (a !== 'cam' || b !== 'log') text(g, name, (p[0] + q[0]) / 2 + (a === 'brain' ? 10 : -10), (p[1] + q[1]) / 2 + 20, DIM, small ? 11 : 13, a === 'brain' ? 'left' : 'right'); }
    for (const [k, [icon, name]] of Object.entries(NODES)) {
      const [x, y] = at(k), bw = small ? 92 : 128, bh = small ? 50 : 62, idle = (kind !== 'topic' && (k === 'cam' || k === 'log')) || (off && k === 'brain');
      g.globalAlpha = idle ? 0.35 : 1;
      box(g, x - bw / 2, y - bh / 2, bw, bh, now - (got[k] ?? -1e9) < 500 ? '#dcfce7' : '#fff');
      text(g, icon, x, y + 2, INK, small ? 18 : 23, 'center'); text(g, off && k === 'brain' ? 'off' : name, x, y + bh / 2 - 8, INK, small ? 10.5 : 12.5, 'center');
      g.globalAlpha = 1;
    }
    msgs = msgs.filter((m) => now - m.at < FLY);
    for (const m of msgs) {
      const s = smooth(Math.max(0, Math.min(1, (now - m.at) / FLY))), [a, b] = [at(m.from), at(m.to)], x = a[0] + (b[0] - a[0]) * s, y = a[1] + (b[1] - a[1]) * s;
      g.font = `800 13px ${FONT}`;
      const tw = g.measureText(m.label).width + 40;
      g.fillStyle = m.color; g.beginPath(); g.roundRect(x - tw / 2, y - 14, tw, 28, 14); g.fill();
      text(g, `📨 ${m.label}`, x, y + 5, '#fff', 13, 'center', 800);
    }
  });
}

// ---- 9: only two cameras ----
{
  const start = (): Pose => ({ ...HOME, ...ik({ x: 18, y: 0, z: 14 }, 88)!.q, gripper: 80 }), { scene, arm } = robot('m9', start(), { table: true }), cube = new Cube((m) => scene.send(m)), cams = feeds($('m9'), scene);
  let blind = true, won = 0, t0 = 0;
  const say = (h: string) => ($('m9-goal').innerHTML = h), HELP = '🎯 Go above the cube, go down, close, lift, and put it on the blue target.';
  arm.onPose = (q) => {
    const was = cube.held;
    scene.send({ type: 'pose', role: 'follower', q: cube.arm(q) });
    if (cube.held && !was) say('🤏 <b>You have it!</b> Lift it and bring it to the blue target.');
    if (!cube.held && was) {
      if (cube.good) { won++; say(`🎉 <b>Delivered in ${Math.round((performance.now() - t0) / 1000)} seconds</b>${blind ? ', and only by camera!' : '. Now try it with the cameras only.'}`); confetti(); } else say('It isn’t on the target yet. Pick it up again.');
    }
  };
  const again = () => { t0 = performance.now(); arm.set(start()); cube.put(17 + 6 * Math.random(), 3 + 8 * Math.random()); cube.aim(18, -9); say(HELP); };
  again();
  cube.put(20, 6);
  jog($('m9-jog'), () => arm.q, (q) => arm.set(q), $('m9'));
  const show = () => { cams(blind); $('m9-peek').textContent = blind ? '🤖 Show the whole arm' : '🎥 Cameras only'; };
  show();
  $('m9-peek').onclick = () => { blind = !blind; show(); };
  $('m9-reset').onclick = again;
}

// ---- 10: find the cube ----
{
  const ASIDE = { shoulder_pan: 100, shoulder_lift: -50, elbow_flex: 40, wrist_flex: 20, wrist_roll: 0, gripper: 60 }, { scene, arm } = robot('m10', { ...HOME, ...ASIDE }, { table: true }), cube = new Cube((m) => scene.send(m));
  const x = slider('m10-x', (v) => `${v} cm`, () => put()), y = slider('m10-y', (v) => `${v} cm`, () => put()), T = slider('m10-t', String, () => look());
  const g = $<HTMLCanvasElement>('m10-pic').getContext('2d')!, go = $<HTMLButtonElement>('m10-go'), shot = $<HTMLButtonElement>('m10-shot'), run = runner((on) => { shot.disabled = on; go.disabled = on || !goal; x.off(on); y.off(on); });
  let picture: Uint8Array | null = null, goal: Point | null = null;
  scene.send({ type: 'show', pad: false, blue: true });
  function put() { cube.put(x.v, y.v); picture = goal = null; go.disabled = true; scene.send({ type: 'balls', at: [] }); g.clearRect(0, 0, 80, 60); $('m10-math').textContent = 'The cube has moved. Take a new photo.'; }
  put();
  $('m10-math').textContent = 'Take a photo first.';
  function look() {
    if (!picture) return;
    const img = g.createImageData(80, 60);
    let n = 0, cs = 0, rs = 0;
    for (let i = 0; i < 4800; i++) {
      const [r, gr, b] = [picture[i * 3], picture[i * 3 + 1], picture[i * 3 + 2]], hit = b - r > T.v;
      if (hit) { n++; cs += i % 80; rs += Math.floor(i / 80); }
      img.data.set(hit ? [255, 40, 160, 255] : [r, gr, b, 255], i * 4);
    }
    g.putImageData(img, 0, 0);
    goal = null;
    const out = [`blue − red > ${T.v}:  ${n} pixels (pink)`];
    if (!n) out.push('<span class="bad">Nothing is blue enough. Lower the threshold.</span>');
    else {
      const col = cs / n + 0.5, row = rs / n + 0.5, px = 35 - row / 2, py = 20 - col / 2, off = Math.hypot(px - x.v, py - y.v);
      g.strokeStyle = '#facc15'; g.lineWidth = 1; g.beginPath(); g.moveTo(col - 5, row); g.lineTo(col + 5, row); g.moveTo(col, row - 5); g.lineTo(col, row + 5); g.stroke();
      out.push(`middle: column ${num(col)}, row ${num(row)}`, `x = 35 − ${num(row)} / 2 = ${num(px)} cm`, `y = 20 − ${num(col)} / 2 = ${num(py)} cm`);
      if (n > 400) out.push('<span class="bad">That is far too much for a small cube. Raise the threshold.</span>');
      else { goal = { x: px, y: py, z: 5 }; out.push(`really at (${x.v}, ${num(y.v)}): ${num(off)} cm off`); }
    }
    go.disabled = !goal || run.on;
    $('m10-math').innerHTML = out.join('<br>');
  }
  shot.onclick = () => void run(async (signal) => {
    await arm.move({ ...arm.q, shoulder_lift: -50, elbow_flex: 40 }, arm.q.shoulder_pan > 90 ? 0.05 : 0.6, false, signal);
    await arm.move(ASIDE, arm.q.shoulder_pan > 90 ? 0.1 : 1, false, signal); // out of the picture
    await sleep(250, signal);
    picture = await scene.photo();
    if (picture) look(); else $('m10-math').textContent = 'The camera needs 3D graphics, and this browser can’t show them.';
  });
  go.onclick = () => void run(async (signal) => {
    const p = goal!;
    scene.send({ type: 'balls', at: [{ ...p, state: 'next' }] });
    await goTo(arm, { ...p, z: 12 }, 1.4, signal, 80);
    await goTo(arm, p, 1.1, signal, 80);
    scene.send({ type: 'balls', at: [{ ...p, state: 'hit' }] });
    $('m10-math').innerHTML += '<br>🎉 There it is, 5 cm above the cube. It found it alone!';
    confetti();
  });
}

// ---- 11: ten demonstrations ----
{
  const N = 60, MOST = 10;
  let A = twoLink(640, 380);
  const c = fit('m11', (w, h) => { A = twoLink(w, h); });
  let demos: Two[][] = [], now: Two[] | null = null, q: Two = [1.4, -1.6], play: number | null = null, won = false, meant: Two[] | null = null; // points as parts of the picture's scale
  const to = ([x, y]: Two): Two => [A.bx + x * A.s, A.by - y * A.s], from = (x: number, y: number): Two => [(x - A.bx) / A.s, (A.by - y) / A.s];
  const resample = (p: Two[]) => { // the same number of points, evenly along the way
    const len = [0]; p.forEach((v, i) => { if (i) len.push(len[i - 1] + Math.hypot(v[0] - p[i - 1][0], v[1] - p[i - 1][1])); });
    let k = 0;
    return Array.from({ length: N }, (_, i) => { const s = (len.at(-1)! * i) / (N - 1); while (k < p.length - 2 && len[k + 1] < s) k++; const f = (s - len[k]) / (len[k + 1] - len[k] || 1); return [p[k][0] + (p[k + 1][0] - p[k][0]) * f, p[k][1] + (p[k + 1][1] - p[k][1]) * f] as Two; });
  };
  const learned = (): Two[] => Array.from({ length: N }, (_, i) => [0, 1].map((k) => demos.reduce((s, d) => s + d[i][k], 0) / demos.length) as Two);
  // how shaky a line is: how far each point is from the middle of its neighbours
  const shaky = (p: Two[]) => p.slice(2, -2).reduce((s, v, i) => s + Math.hypot(v[0] - (p[i][0] + p[i + 4][0]) / 2, v[1] - (p[i][1] + p[i + 4][1]) / 2), 0) / (N - 4);
  function show() {
    const n = demos.length;
    ($('m11-play') as HTMLButtonElement).disabled = !n || play !== null; ($('m11-auto') as HTMLButtonElement).disabled = n >= MOST;
    $('m11-data').textContent = n ? `Demonstrations: ${n} / ${MOST}` + (n > 1 ? ` · shakiness of one: ${num(demos.reduce((s, d) => s + shaky(d), 0) / n, 2)} · of the average: ${num(shaky(learned()), 2)}` : '') : '';
    $('m11-goal').innerHTML = !n ? '✍️ Draw a path inside the grey area, from left to right. Then draw the <b>same</b> path again and again.' : n < MOST ? `👏 ${n} shown. Draw the same path again, or let me add shaky ones.` : '✅ Ten demonstrations! Press <b>Do it alone</b>.';
  }
  show();
  const add = (e: PointerEvent) => { const [x, y] = pointer(c.cv, e); if (A.ik(x, y)) now!.push(from(x, y)); };
  c.cv.addEventListener('pointerdown', (e) => { if (demos.length >= MOST || play !== null) return; c.cv.setPointerCapture(e.pointerId); now = []; add(e); });
  c.cv.addEventListener('pointermove', (e) => { if (now) add(e); });
  const end = () => { if (!now) return; const p = now; now = null; const len = p.reduce((s, v, i) => s + (i ? Math.hypot(v[0] - p[i - 1][0], v[1] - p[i - 1][1]) : 0), 0); if (len > 60) demos.push(resample(p)); show(); };
  c.cv.addEventListener('pointerup', end);
  c.cv.addEventListener('pointercancel', end);
  $('m11-auto').onclick = () => {
    const base = meant ??= demos.length ? learned() : Array.from({ length: N }, (_, i) => { const s = i / (N - 1); return [-150 + 300 * s, 105 + 60 * Math.sin(Math.PI * s) + 18 * Math.sin(3 * Math.PI * s)] as Two; });
    const some = Math.min(3, MOST - demos.length);
    for (let k = 0; k < some; k++) {
      const a = Array.from({ length: 6 }, () => [7 * (Math.random() - 0.5), Math.random() * 7, 3 + k + Math.random() * 14]);
      demos.push(base.map(([x, y], i) => { const wob = (o: number) => a.slice(o, o + 3).reduce((s, [amp, ph, f]) => s + amp * 1.6 * Math.sin(ph + (f * i) / 9), 0); return [x + wob(0), y + wob(3)] as Two; }));
    }
    show();
  };
  $('m11-clear').onclick = () => { demos = []; meant = play = null; show(); };
  $('m11-play').onclick = () => { play = performance.now(); show(); $('m11-goal').innerHTML = '🤖 The robot is doing it alone…'; };
  animate(c, (time) => {
    const { g, w, h } = c;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#e9eef5'; g.beginPath(); g.arc(A.bx, A.by, A.L1 + A.L2 - 2, Math.PI, 0); g.fill();
    demos.forEach((d) => line(g, d.map(to), '#fb718577', 2));
    if (now && now.length > 1) line(g, now.map(to), RED, 3);
    if (demos.length) {
      const L = learned();
      if (demos.length > 1) line(g, L.map(to), BLUE, 2.5, [7, 5]);
      if (play !== null) {
        const s = Math.min(1, (time - play) / 3500), i = Math.round(s * (N - 1));
        q = A.ik(...to(L[i])) ?? q;
        line(g, L.slice(0, i + 1).map(to), '#ff6a1c', 5);
        if (s >= 1) {
          play = null;
          const ten = demos.length === MOST;
          show();
          $('m11-goal').innerHTML = ten ? '🎉 <b>Calmer than any of your ten!</b> The wobbles were random, so they cancelled out.' : `🤖 Done, from ${demos.length} demonstration${demos.length > 1 ? 's' : ''}. Does it get calmer with ten?`;
          if (ten && !won) { won = true; confetti(); }
        }
      }
    }
    A.draw(g, q);
    text(g, 'pink: your demonstrations', 12, 20, RED, 12.5); text(g, 'blue: what the robot learned', 12, 38, BLUE, 12.5);
  });
}
