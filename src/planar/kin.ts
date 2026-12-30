// The planar robot: three joints that all turn flat on the mat. No browser code.
//
// ⚠️ The link lengths and joint limits are estimates from a photo of the robot
// on its printed grid. Replace them with the real ones here: the pictures, the
// explanations, the missions and the tests all use these numbers.
export const LINKS: Links = [13, 9, 7]; // cm: base to elbow, elbow to wrist, wrist to pen
export type Links = [number, number, number];

export const JOINTS = ['base', 'elbow', 'wrist'] as const;
export type Joint = (typeof JOINTS)[number];
export type Angles = Record<Joint, number>; // degrees; base from the mat's 0° line, the others from "straight on"
export const LIMITS: Record<Joint, [number, number]> = { base: [0, 180], elbow: [-135, 135], wrist: [-90, 90] };
export const INFO: Record<Joint, { name: string; emoji: string }> = { base: { name: 'Base', emoji: '🙆' }, elbow: { name: 'Elbow', emoji: '💪' }, wrist: { name: 'Wrist', emoji: '✋' } };
export const START: Angles = { base: 60, elbow: 40, wrist: 20 };
export const MAT = { x: 30, y: 30 }; // the grid: 30 cm to each side, 30 cm forward

export interface Point { x: number; y: number }
const rad = Math.PI / 180;
export const reach = (l: Links = LINKS) => l[0] + l[1] + l[2];
export const inside = (q: Angles) => JOINTS.every((j) => q[j] >= LIMITS[j][0] - 1e-6 && q[j] <= LIMITS[j][1] + 1e-6);

/** Forward kinematics: base, elbow, wrist and pen on the mat (cm). */
export function chain(q: Angles, l: Links = LINKS): [Point, Point, Point, Point] {
  const out: Point[] = [{ x: 0, y: 0 }];
  let a = 0;
  JOINTS.forEach((j, i) => {
    a += q[j];
    const p = out[i];
    out.push({ x: p.x + l[i] * Math.cos(a * rad), y: p.y + l[i] * Math.sin(a * rad) });
  });
  return out as [Point, Point, Point, Point];
}
export const fk = (q: Angles, l: Links = LINKS) => chain(q, l)[3];

const off = (p: Point, a: Point, b: Point) => {
  const dx = b.x - a.x, dy = b.y - a.y, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - a.x - k * dx, p.y - a.y - k * dy);
};
/** Some angles don't work together: the pen would hit the robot itself, or the arm would leave the mat behind the base.
 *  Null if this pose is fine. */
export function clash(q: Angles, l: Links = LINKS): 'body' | 'mat' | null {
  const [o, e, w, t] = chain(q, l), half = { x: (w.x + t.x) / 2, y: (w.y + t.y) / 2 };
  if (Math.min(off(t, o, e), off(half, o, e)) < 2.6 || Math.hypot(w.x, w.y) < 3.6 || Math.hypot(t.x, t.y) < 3.4) return 'body';
  return t.y < -0.01 || w.y < -1.5 || e.y < -1.5 ? 'mat' : null;
}
export const WHY = { body: 'the arm would hit itself', mat: 'the arm would leave the mat' };
/** What stops a movement on its way, if anything. An arm that is already in a bad place may leave it. */
export function blocked(from: Angles, to: Partial<Angles>): string | null {
  const js = JOINTS.filter((j) => to[j] !== undefined), n = Math.max(1, Math.ceil(Math.max(0, ...js.map((j) => Math.abs(to[j]! - from[j]))) / 4));
  let out = !!clash(from);
  for (let k = 1; k <= n; k++) {
    const no = clash({ ...from, ...Object.fromEntries(js.map((j) => [j, from[j] + ((to[j]! - from[j]) * k) / n])) });
    if (no && !out) return `On this move ${WHY[no]}. Choose other angles, or go there in two moves.`;
    out &&= !!no;
  }
  return null;
}
/** One joint turns towards `v`. How far does it get, and what stops it? */
export function turn(q: Angles, j: Joint, v: number): { v: number; why: string | null } {
  const [lo, hi] = LIMITS[j], goal = Math.max(lo, Math.min(hi, v)), way = Math.sign(goal - q[j]);
  let at = q[j], out = !!clash(q);
  while (at !== goal) {
    const next = Math.abs(goal - at) <= 1 ? goal : Math.round(at + way), no = clash({ ...q, [j]: next });
    if (no && !out) return { v: at, why: WHY[no] };
    out &&= !!no;
    at = next;
  }
  return { v: at, why: null };
}
export const free = (q: Angles, j: Joint): [number, number] => [turn(q, j, LIMITS[j][0]).v, turn(q, j, LIMITS[j][1]).v];

/** Which way the elbow bends, seen from the base. */
export type Bend = 'left' | 'right';
const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

/** Inverse kinematics with the law of cosines. The wrist stays straight if it can, so elbow-to-pen
 *  is one link. Close to the base the wrist folds just as far as it must. */
export function ik(p: Point, bend: Bend, l: Links = LINKS): Angles | null {
  const s = bend === 'left' ? 1 : -1, d2 = p.x * p.x + p.y * p.y;
  for (let w = 0; w <= LIMITS.wrist[1]; w += 0.5) {
    const ex = l[1] + l[2] * Math.cos(w * rad), ey = l[2] * Math.sin(w * rad), b = Math.hypot(ex, ey), skew = Math.atan2(ey, ex) / rad;
    const c = (d2 - l[0] * l[0] - b * b) / (2 * l[0] * b);
    if (Math.abs(c) > 1 + 1e-9) continue;
    const e = Math.acos(Math.max(-1, Math.min(1, c)));
    const shoulder = Math.atan2(p.y, p.x) - s * Math.atan2(b * Math.sin(e), l[0] + b * Math.cos(e));
    let base = wrap(shoulder / rad);
    if (base < -179.999) base = 180;
    const q = { base, elbow: s * (e / rad - skew), wrist: s * w };
    if (s * q.elbow >= -1e-6 && inside(q) && !clash(q, l)) return q; // the elbow really bends that way
  }
  return null;
}
/** Either elbow, the one that is asked for first. */
export const ikAny = (p: Point, first: Bend, l: Links = LINKS) => ik(p, first, l) ?? ik(p, first === 'left' ? 'right' : 'left', l);
export const bendOf = (q: Angles): Bend => (q.elbow >= 0 ? 'left' : 'right');
