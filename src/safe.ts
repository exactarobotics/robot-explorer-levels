// Does the arm fit where these angles put it? Each joint has its own ends, but
// some angles only work together: a folded arm runs into its own base, and a
// low one into the table. The shapes below are balls and boxes around the parts
// of the 3D model, and were checked against 16 000 poses of the model itself.
import { MOTOR_INFO, MOTORS, type Motor, type Pose } from './arm.ts';
import { BODY, chain } from './kin.ts';

export type Part = 'table' | 'base' | 'arm';
type Box = [number, number, number, number, number]; // x from, to · half width · z from, to (cm)

/** The foot with the electronics: it stands still. x forward from the base motor's axis. */
const FOOT: Box[] = [[-6.6, 1.6, 5.2, 0, 1.6], [-6.6, 0.8, 2.3, 1.6, 6.6]];
/** What turns with the base motor. */
const TURRET: Box[] = [[-0.8, 4.6, 2.2, 1.8, 12.2]];
/** Balls along the hand: how far from the wrist to the tip (0 to 1), and how thick (cm). */
const HAND: [number, number][] = [[0, 1.7], [0.2, 1.7], [0.42, 2.6], [0.6, 2.2], [0.8, 1.3], [0.97, 0.7]];
const FORE: [number, number][] = [[0.3, 1.6], [0.5, 1.6], [0.7, 1.6], [0.9, 1.6]];

const toBox = (x: number, y: number, z: number, [x0, x1, w, z0, z1]: Box) => {
  const dx = Math.max(x0 - x, x - x1), dy = Math.abs(y) - w, dz = Math.max(z0 - z, z - z1);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(0, Math.max(dx, dy, dz));
};
const toLine = (x: number, z: number, a: number[], b: number[]) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - k * dx, z - a[1] - k * dz);
};

/** The moving finger, when it is open: where it starts on the hand, and how long it is (cm). */
const JAW = { at: 0.42, long: 9 };
/** The parts must stay this far apart, in cm. */
const APART = 0.5;
/** The real arm's angles can be a few degrees off, and its own body stops it anyway. So it may look a little too close. */
const REAL_SLACK = 1.1;
/** Lowest the tip may be sent, in cm above the table. */
export const FLOOR = 0.8;

const rad = Math.PI / 180;
/** The room left in cm, and what is in the way. Below 0 this pose is not allowed. `real`: for the real arm. */
export function room(q: Pose, floor = FLOOR, real = false): { left: number; near: Part } {
  const cos = Math.cos(q.shoulder_pan * rad), sin = Math.sin(q.shoulder_pan * rad), c = chain({ ...q, shoulder_pan: 0 });
  const e = [c.elbow.x, c.elbow.z], w = [c.wrist.x, c.wrist.z], t = [c.tip.x, c.tip.z], s = [BODY.r0, BODY.z0], apart = real ? APART - REAL_SLACK : APART;
  let left = Infinity, near: Part = 'table';
  const see = (d: number, part: Part) => { if (d < left) { left = d; near = part; } };
  see(Math.min(t[1], w[1] - 2) - floor, 'table');
  const ball = (x: number, z: number, r: number, hand: boolean) => {
    for (const b of FOOT) see(toBox(x * cos, x * sin, z, b) - r - apart, 'base');
    for (const b of TURRET) see(toBox(x, 0, z, b) - r - apart, 'base');
    if (hand) see(toLine(x, z, s, e) - r - 1.9 - apart, 'arm');
    if (hand && !real) see(z - r, 'table');
  };
  for (const [k, r] of HAND) ball(w[0] + (t[0] - w[0]) * k, w[1] + (t[1] - w[1]) * k, r, true);
  for (const [k, r] of FORE) ball(e[0] + (w[0] - e[0]) * k, e[1] + (w[1] - e[1]) * k, r, false);
  if (!real) {
    const open = (q.gripper * 1.1 - 10) * rad, down = (q.shoulder_lift + q.elbow_flex + q.wrist_flex + BODY.a3) * rad;
    see(w[1] + (t[1] - w[1]) * JAW.at + JAW.long * (Math.cos(open) * Math.cos(down) + Math.sin(open) * Math.cos(q.wrist_roll * rad) * Math.sin(down)) - 0.6, 'table');
  }
  return { left, near };
}

/** Where a movement from one pose to another has to stop: null if it is free. An arm that is already
 *  too close may move, as long as it doesn't get closer. */
export function hits(from: Pose, to: Partial<Pose>, floor = FLOOR, real = false, slack = 0): Part | null {
  const ms = MOTORS.filter((m) => to[m] !== undefined && to[m] !== from[m]), far = Math.max(0, ...ms.map((m) => Math.abs(to[m]! - from[m])));
  let least = Math.min(0, room(from, floor, real).left - slack);
  for (let n = Math.max(1, Math.ceil(far / 4)), k = 1; k <= n; k++) {
    const r = room({ ...from, ...Object.fromEntries(ms.map((m) => [m, from[m] + ((to[m]! - from[m]) * k) / n])) }, floor, real);
    if (r.left < least - 1e-6) return r.near;
    least = Math.min(0, Math.max(least, r.left));
  }
  return null;
}
/** One joint turns from where it is towards `v`. How far does it get, and what stops it? */
export function turn(q: Pose, m: Motor, v: number, floor = FLOOR, real = false): { v: number; near: Part | null } {
  const [lo, hi] = MOTOR_INFO[m].range, goal = Math.max(lo, Math.min(hi, v)), way = Math.sign(goal - q[m]);
  let at = q[m], least = Math.min(0, room(q, floor, real).left);
  while (at !== goal) {
    const next = Math.abs(goal - at) <= 1 ? goal : Math.round(at + way), r = room({ ...q, [m]: next }, floor, real);
    if (r.left < least - 1e-6) return { v: at, near: r.near };
    least = Math.min(0, Math.max(least, r.left));
    at = next;
  }
  return { v: at, near: null };
}
/** From here, how far can this joint turn each way? */
export const free = (q: Pose, m: Motor, floor = FLOOR, real = false): [number, number] => {
  const [lo, hi] = MOTOR_INFO[m].range;
  return m === 'wrist_roll' && q.gripper < 25 ? [lo, hi] : [turn(q, m, lo, floor, real).v, turn(q, m, hi, floor, real).v];
};
const THING: Record<Part, string> = { table: 'the table', base: 'the robot’s own base', arm: 'the arm itself' };
/** “the hand would hit the robot’s own base” */
export const because = (near: Part) => `the arm would hit ${THING[near]}`;
export const stopped = (name: string, v: number, near: Part, unit = '°') => `✋ <b>${name} stops at ${Math.round(v)}${unit}</b>: ${because(near)}. Move another joint first.`;
