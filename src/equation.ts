// The forward kinematics of the arm as living equations. Every joint has its own
// colour. When one angle changes, only what depends on it lights up, with its old
// and new value, and a sentence says what happened.
import { MOTORS, type Motor, type Pose } from './arm.ts';
import { BODY, fk } from './kin.ts';

export const FIVE: Motor[] = MOTORS.slice(0, 5);
export const THETA: Record<string, string> = { shoulder_pan: 'θ₁ base', shoulder_lift: 'θ₂ shoulder', elbow_flex: 'θ₃ elbow', wrist_flex: 'θ₄ wrist bend', wrist_roll: 'θ₅ wrist twist' };
/** One colour for each joint: on its slider, on the arm and in the equations. */
export const COLOR: Record<string, string> = { shoulder_pan: '#1d4ed8', shoulder_lift: '#c2410c', elbow_flex: '#047857', wrist_flex: '#7c3aed', wrist_roll: '#be185d' };

const rad = (d: number) => (d * Math.PI) / 180;
const n = (v: number, d = 1) => (Object.is(Number(v.toFixed(d)), -0) ? 0 : v).toFixed(d).replace('-', '−');
const deg = (v: number) => (n(v, 0).startsWith('−') ? `(${n(v, 0)}°)` : `${n(v, 0)}°`);
const plus = (v: number, d = 1) => `${v < -0.5 * 10 ** -d ? '−' : '+'} ${n(Math.abs(v), d)}`;

type Values = { q: Pose; f: number[]; s: number[]; c: number[]; alpha: number; beta: number; gamma: number; r: number; z: number; x: number; y: number };
function work(q: Pose): Values {
  const { r0, z0, L1, L2, L3, a1, a2, a3 } = BODY, beta = q.shoulder_lift + q.elbow_flex + q.wrist_flex, p = fk(q);
  const f = [q.shoulder_lift + a1, q.shoulder_lift + q.elbow_flex + a2, beta + a3], L = [L1, L2, L3], s = f.map((v, i) => L[i] * Math.sin(rad(v))), c = f.map((v, i) => L[i] * Math.cos(rad(v)));
  return { q, f, s, c, alpha: q.wrist_roll, beta, gamma: -q.shoulder_pan, r: r0 + s[0] + s[1] + s[2], z: z0 + c[0] + c[1] + c[2], x: p.x, y: p.y };
}
const RESULTS = [['β', 'beta', '°', 0], ['γ', 'gamma', '°', 0], ['α', 'alpha', '°', 0], ['r', 'r', ' cm', 1], ['z', 'z', ' cm', 1], ['x', 'x', ' cm', 1], ['y', 'y', ' cm', 1]] as const;
type Key = (typeof RESULTS)[number][1];
const and = (list: string[]) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);

/** Fills `host`, and `strip` with only the seven results, to put right beside the sliders. Call the result with every new pose, and with the joint the student is moving, if any. */
export function equation(host: HTMLElement, strip?: HTMLElement) {
  const open = new Set<Key>();
  let was: Values | null = null, now: Values | null = null, moved: Motor | null = null, at = 0;
  host.classList.add('eq');
  strip?.classList.add('eq-strip');
  /** A part of an equation. It lights up when one of `by` is the joint that moves. */
  const part = (text: string, by: Motor[], own?: Motor) => `<span class="${moved && by.includes(moved) ? 'hot' : ''}"${own ? ` style="--j:${COLOR[own]}"` : ''}${own ? ' data-own' : ''}>${text}</span>`;
  /** A value with the one it had before: 25° → 40° */
  const from = (old: number, v: number, u: string, d: number) => (moved && n(old, d) !== n(v, d) ? `<s>${n(old, d)}${u}</s> → ` : '');
  const [t1, t2, t3, t4, t5] = FIVE, INSIDE = [[t2], [t2, t3], [t2, t3, t4]];
  function draw() {
    const v = now!, o = was ?? v, q = v.q;
    const angle = (m: Motor) => part(`${from(o.q[m], q[m], '°', 0)}${n(q[m], 0)}°`, [m], m);
    const name = (m: Motor) => part(THETA[m].slice(0, 2), [m], m), sum = [t2, t3, t4];
    /** The new value, with the old one before it if it changed. */
    const result = (k: Key) => { const [, , u, d] = RESULTS.find((x) => x[1] === k)!; return `<b class="${moved && n(o[k], d) !== n(v[k], d) ? 'hot' : ''}">${from(o[k], v[k], '', d)}${n(v[k], d)}${u}</b>`; };
    // one low row for each value, so that all seven fit on one screen; a tap opens the steps in between
    const row = (label: string, what: string, by: Motor[], formula: string, numbers: string, k: Key, more = '') => `<div class="calc${!moved ? '' : by.includes(moved) ? ' on' : ' off'}"><h4>${label}${more ? `<button class="steps" data-k="${k}" aria-expanded="${open.has(k)}" aria-label="All steps for ${label}" title="All steps">${open.has(k) ? '−' : '+'}</button>` : ''}<small>${what}</small></h4><div><p><i>=</i> ${formula}</p><p><i>=</i> ${numbers}</p>${open.has(k) ? `<p class="more">${more}</p>` : ''}</div>${result(k)}</div>`;
    const long = [BODY.L1, BODY.L2, BODY.L3];
    const arrows = (fn: 'sin' | 'cos', first: number) => `${n(first)} ${[0, 1, 2].map((i) => `+ ${part(`${n(long[i])}·${fn} ${deg(v.f[i])}`, INSIDE[i])}`).join(' ')}`;
    const steps = (fn: 'sin' | 'cos', first: number) => `${[0, 1, 2].map((i) => `φ${'₁₂₃'[i]} = ${INSIDE[i].map(name).join(' + ')} + ${n([BODY.a1, BODY.a2, BODY.a3][i])}° = ${part(`${n(v.f[i], 0)}°`, INSIDE[i])}`).join('<br>')}<br>= ${n(first)} ${(fn === 'sin' ? v.s : v.c).map((x, i) => part(plus(x), INSIDE[i])).join(' ')}`;
    const phi = (fn: string) => [1, 2, 3].map((i) => part(`L${'₁₂₃'[i - 1]}·${fn} φ${'₁₂₃'[i - 1]}`, INSIDE[i - 1])).join(' + ');
    const all = [t2, t3, t4], four = [t1, ...all];
    host.innerHTML = `<p class="told" aria-live="polite">${told()}</p><div class="rows">${[
      row('β', 'pitch', all, sum.map(name).join(' + '), sum.map((m) => (q[m] < 0 ? `(${angle(m)})` : angle(m))).join(' + '), 'beta'),
      row('γ', 'yaw', [t1], `−${name(t1)}`, `−(${angle(t1)})`, 'gamma'),
      row('α', 'roll', [t5], name(t5), angle(t5), 'alpha'),
      row('r', 'out', all, `r₀ + ${phi('sin')}`, arrows('sin', BODY.r0), 'r', steps('sin', BODY.r0)),
      row('z', 'up', all, `z₀ + ${phi('cos')}`, arrows('cos', BODY.z0), 'z', steps('cos', BODY.z0)),
      row('x', 'forward', four, `${part('r', all)} · cos ${part('γ', [t1])}`, `${part(n(v.r), all)} · cos ${part(deg(v.gamma), [t1])}`, 'x'),
      row('y', 'left', four, `${part('r', all)} · sin ${part('γ', [t1])}`, `${part(n(v.r), all)} · sin ${part(deg(v.gamma), [t1])}`, 'y'),
    ].join('')}</div>`;
    if (strip) strip.innerHTML = RESULTS.map(([label, k, u, d]) => { const new_ = moved && n(o[k], d) !== n(v[k], d); return `<div class="${new_ ? 'hot' : ''}"><span>${label}</span><b>${n(v[k], d)}${u}</b><small>${new_ ? `was ${n(o[k], d)}` : moved ? 'same' : '&nbsp;'}</small></div>`; }).join('');
  }
  host.addEventListener('click', (e) => {
    const k = (e.target as HTMLElement).closest<HTMLElement>('.steps')?.dataset.k as Key | undefined;
    if (!k) return;
    if (!open.delete(k)) open.add(k);
    draw();
    host.querySelector<HTMLElement>(`[data-k="${k}"]`)!.focus({ preventScroll: true });
  });
  function told() {
    if (!moved || !was || !now) return '👆 Move one slider. Everything it changes lights up here, in its colour.';
    const same = (k: Key, d: number) => n(was![k], d) === n(now![k], d), who = `<b style="color:${COLOR[moved]}">${THETA[moved]}</b>`;
    if (n(was.q[moved], 0) === n(now.q[moved], 0)) return `${who} is back at ${n(now.q[moved], 0)}°, so everything is as before.`;
    const yes = RESULTS.filter(([, k, , d]) => !same(k, d)).map((x) => x[0]), no = RESULTS.filter(([, k, , d]) => same(k, d)).map((x) => x[0]);
    return `You moved ${who} from ${n(was.q[moved], 0)}° to ${n(now.q[moved], 0)}°. So <b>${and(yes)}</b> changed${no.length ? `, and ${and(no)} stayed the same` : ''}.`;
  }
  return (pose: Pose, by: Motor | null = null) => {
    const next = work({ ...pose }), t = performance.now();
    // a new joint, or the same one after a pause: compare with where it is now
    if (by && (by !== moved || t - at > 1500)) { was = now ?? next; moved = by; }
    if (by) at = t;
    else if (FIVE.some((m) => m !== moved && now && Math.abs(now.q[m] - next.q[m]) > 0.5)) { moved = null; was = null; }
    now = next;
    draw();
    return next;
  };
}
