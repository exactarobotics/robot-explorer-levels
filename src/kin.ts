// Where the gripper tip is for a set of joint angles (forward kinematics), and
// the angles that put it somewhere (inverse kinematics). The numbers come from
// the official SO-101 model (so101_new_calib.urdf), so they match the 3D arm.
//
// Coordinates in cm, seen from the arm: x forward, y to its left, z up. x and y
// start at the base motor's axis and z at the table.
import type { Pose } from './arm.ts';
import { MOTOR_INFO } from './arm.ts';

export interface Point { x: number; y: number; z: number }
export const SIDE = 3; // cm: the cube on the table

const SHOULDER = { r: 3.04, z: 11.66 };
// Each part as (forward, up) when every joint is at 0.
const UPPER = [2.8, 11.257], FORE = [13.49, 0.52], HAND = [15.923, -0.79];
export const L1 = Math.hypot(...UPPER), L2 = Math.hypot(...FORE), L3 = Math.hypot(...HAND);
// Their directions, measured from straight up.
const A1 = Math.atan2(UPPER[0], UPPER[1]), A2 = Math.atan2(FORE[0], FORE[1]), A3 = Math.atan2(HAND[0], HAND[1]);
/** The same numbers for the lessons: the shoulder's place (cm), each part's length (cm) and its direction from straight up at 0° (degrees). */
export const BODY = { r0: SHOULDER.r, z0: SHOULDER.z, L1, L2, L3, a1: (A1 * 180) / Math.PI, a2: (A2 * 180) / Math.PI, a3: (A3 * 180) / Math.PI };

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
/** Turn (forward, up) forwards and down by `a` radians. */
const tip = ([f, u]: number[], a: number) => [f * Math.cos(a) + u * Math.sin(a), u * Math.cos(a) - f * Math.sin(a)];

type Arm5 = Pick<Pose, 'shoulder_pan' | 'shoulder_lift' | 'elbow_flex' | 'wrist_flex'>;

/** The elbow, the wrist and the gripper tip. */
export function chain(q: Arm5): { elbow: Point; wrist: Point; tip: Point } {
  const t1 = rad(q.shoulder_lift), t2 = t1 + rad(q.elbow_flex), t3 = t2 + rad(q.wrist_flex), b = rad(q.shoulder_pan);
  let r = SHOULDER.r, z = SHOULDER.z;
  const add = (part: number[], a: number): Point => {
    const [df, du] = tip(part, a);
    r += df;
    z += du;
    return { x: r * Math.cos(b), y: -r * Math.sin(b), z };
  };
  return { elbow: add(UPPER, t1), wrist: add(FORE, t2), tip: add(HAND, t3) };
}
export const fk = (q: Arm5) => chain(q).tip;

/** Angles that put the tip at a point with the gripper tilted `tilt` degrees down (0 level, 90 straight down), or null. */
export function ikTilt(p: Point, tilt: number): Arm5 | null {
  const t3 = rad(tilt), [hf, hu] = tip(HAND, t3);
  const f = Math.hypot(p.x, p.y) - hf - SHOULDER.r, u = p.z - hu - SHOULDER.z;
  const c = (f * f + u * u - L1 * L1 - L2 * L2) / (2 * L1 * L2); // the law of cosines
  if (c < -1 || c > 1) return null;
  const bend = Math.acos(c);
  const up = Math.atan2(f, u) - Math.atan2(L2 * Math.sin(bend), L1 + L2 * Math.cos(bend));
  const t1 = up - A1, t2 = up + bend - A2;
  const q = { shoulder_pan: -deg(Math.atan2(p.y, p.x)), shoulder_lift: deg(t1), elbow_flex: deg(t2 - t1), wrist_flex: deg(t3 - t2) };
  const ok = (Object.keys(q) as (keyof Arm5)[]).every((m) => q[m] >= MOTOR_INFO[m].range[0] && q[m] <= MOTOR_INFO[m].range[1]);
  return ok ? q : null;
}

/** Like ikTilt, but free to change the tilt: takes the reachable one closest to `near`. */
export function ik(p: Point, near = 40): { q: Arm5; tilt: number } | null {
  for (let d = 0; d <= 130; d += 2) {
    for (const tilt of d ? [near - d, near + d] : [near]) {
      if (tilt < -60 || tilt > 100) continue;
      const q = ikTilt(p, tilt);
      if (q) return { q, tilt };
    }
  }
  return null;
}
