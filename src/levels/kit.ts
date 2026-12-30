// Small tools the simulations of both levels share.
import { jointName, MOTOR_INFO, MOTORS, unit, type Motor, type Pose } from '../arm.ts';
import { $, still, toast } from '../common.ts';
import { ScreenArm, sleep, Stopped } from '../robot.ts';
import { free, stopped, type Part } from '../safe.ts';
import { zone } from '../zone.ts';
import { arm3d } from '../scene/scene.ts';
import type { Look } from '../scene/worker.ts';

/** A 3D box with an on-screen arm in it. */
export function robot(id: string, start: Partial<Pose> = {}, look: Partial<Look> = {}) {
  const scene = arm3d($(id), look), arm = new ScreenArm();
  arm.onPose = (q) => scene.send({ type: 'pose', role: 'follower', q });
  arm.set(start);
  return { scene, arm };
}
/** One slider for each joint. `changed` moves the arm and says where it had to stop. The green part of a slider is where
 *  the joint can go now, and the grey part is blocked by the table or by the arm itself. Returns a function that shows a pose on them. */
export function jointSliders(host: string, motors: readonly Motor[], q: Pose, changed: (m: Motor, v: number) => { v: number; near: Part | null } | void, label = (m: Motor) => `${MOTOR_INFO[m].emoji} ${jointName(m, true)}`, color: (m: Motor) => string = () => '') {
  $(host).innerHTML = motors.map((m) => `<label${color(m) ? ` style="--j:${color(m)};color:${color(m)}"` : ''}>${label(m)}<span></span><input type="range" min="${MOTOR_INFO[m].range[0]}" max="${MOTOR_INFO[m].range[1]}" value="${Math.round(q[m])}" data-m="${m}" aria-label="${MOTOR_INFO[m].name}"></label>`).join('');
  const note = document.createElement('p');
  note.className = 'freenote';
  note.setAttribute('aria-live', 'polite');
  $(host).after(note);
  const LEGEND = '<i></i> The joint can go here now &nbsp; <i class="no"></i> The table or the arm itself is in the way';
  note.innerHTML = LEGEND;
  const inputs = [...$(host).querySelectorAll('input')];
  const show = (now: Pose, goal: (m: Motor) => number | undefined = () => undefined) => inputs.forEach((x) => {
    const m = x.dataset.m as Motor;
    const at = goal(m) ?? now[m];
    if (document.activeElement !== x || Math.abs(Number(x.value) - at) > 1) x.value = String(Math.round(at));
    x.parentElement!.querySelector('span')!.textContent = `${Math.round(now[m])}${unit(m)}`;
    zone(x, free(now, m));
  });
  inputs.forEach((x) => (x.oninput = () => {
    const m = x.dataset.m as Motor, r = changed(m, Number(x.value));
    if (r) x.value = String(Math.round(r.v));
    note.classList.toggle('stop', !!r?.near);
    note.innerHTML = r?.near ? stopped(label(m).replace(/^\p{Extended_Pictographic}\S* /u, ''), r.v, r.near, unit(m)) : LEGEND;
  }));
  show(q);
  return Object.assign(show, { off: (no: boolean) => inputs.forEach((x) => (x.disabled = no)) });
}
/** A plain slider with its value next to it. */
export function slider(id: string, text: (v: number) => string, changed: (v: number) => void = () => {}) {
  const x = $<HTMLInputElement>(id), out = $(`${id}v`), show = () => (out.textContent = text(Number(x.value)));
  x.oninput = () => { show(); changed(Number(x.value)); };
  show();
  return { get v() { return Number(x.value); }, set v(n: number) { x.value = String(n); show(); }, off: (no: boolean) => (x.disabled = no) };
}
/** Runs one movement at a time in a simulation. Starting a new one ends the one before. */
export function runner(busy: (on: boolean) => void = () => {}) {
  let now: AbortController | null = null;
  const run = async (job: (signal: AbortSignal) => Promise<void>) => {
    now?.abort();
    const me = (now = new AbortController());
    busy(true);
    try { await job(me.signal); } catch (e) {
      if (!(e instanceof Stopped)) toast(`⚠️ ${(e as Error).message}`, 5000);
    } finally { if (now === me) { now = null; busy(false); } }
  };
  // not Object.assign: it would copy `on` once, as false
  return Object.defineProperties(run, { stop: { value: () => { now?.abort(); now = null; busy(false); } }, on: { get: () => !!now } }) as typeof run & { stop: () => void; readonly on: boolean };
}
/** Calls `step(t)` about 50 times a second until `seconds` are over. */
export async function during(seconds: number, signal: AbortSignal, step: (t: number) => void) {
  const t0 = performance.now();
  for (;;) {
    const t = Math.min(seconds, (performance.now() - t0) / 1000);
    step(t);
    if (t >= seconds) return;
    await sleep(20, signal);
  }
}
/** Repeats while the box is on screen (not for people who prefer less motion). */
export function loop(id: string, step: (t: number) => void) {
  let on = false;
  new IntersectionObserver(([e]) => (on = e.isIntersecting)).observe($(id));
  if (!still) setInterval(() => { if (on && !document.hidden) step(performance.now() / 1000); }, 33);
}
export const tiles = (id: string, list: [string, string][]) => { $(id).innerHTML = list.map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join(''); };
export const num = (v: number, d = 1) => (Object.is(Number(v.toFixed(d)), -0) ? 0 : v).toFixed(d).replace('-', '−');
export const ALL = MOTORS;

// ---- a flat two-part arm --------------------------------------------------------
export type Two = [number, number];
export function twoLink(w: number, h: number) {
  const s = Math.min(w / 640, h / 400), L1 = 135 * s, L2 = 115 * s, bx = w / 2, by = h - 40 * s;
  const joints = ([a, b]: Two) => {
    const ex = bx + L1 * Math.cos(a), ey = by - L1 * Math.sin(a);
    return [[bx, by], [ex, ey], [ex + L2 * Math.cos(a + b), ey - L2 * Math.sin(a + b)]] as Two[];
  };
  return {
    s, L1, L2, bx, by,
    ik(x: number, y: number): Two | null {
      const dx = x - bx, dy = by - y, k = (dx * dx + dy * dy - L1 * L1 - L2 * L2) / (2 * L1 * L2);
      if (k < -1 || k > 1 || dy < -10 * s) return null;
      const b = -Math.acos(k);
      return [Math.atan2(dy, dx) - Math.atan2(L2 * Math.sin(b), L1 + L2 * Math.cos(b)), b];
    },
    draw(g: CanvasRenderingContext2D, q: Two) {
      const [b, e, t] = joints(q);
      g.fillStyle = '#c9bfae'; g.fillRect(bx - 34 * s, by, 68 * s, 16 * s);
      g.lineCap = 'round';
      for (const [from, to, wide, color] of [[b, e, 22, '#e9e0cf'], [e, t, 17, '#7d7a75']] as const) {
        for (const [extra, c] of [[5, '#1f2638'], [0, color]] as const) {
          g.strokeStyle = c; g.lineWidth = (wide + extra) * s;
          g.beginPath(); g.moveTo(...from); g.lineTo(...to); g.stroke();
        }
      }
      for (const [p, r] of [[b, 15], [e, 12]] as const) { g.fillStyle = '#1f2622'; g.strokeStyle = '#1fa04a'; g.lineWidth = 3; g.beginPath(); g.arc(...p, r * s, 0, 7); g.fill(); g.stroke(); }
      g.fillStyle = '#ff6a1c'; g.strokeStyle = '#1f2638'; g.lineWidth = 2; g.beginPath(); g.arc(...t, 9 * s, 0, 7); g.fill(); g.stroke();
      return t;
    },
  };
}
