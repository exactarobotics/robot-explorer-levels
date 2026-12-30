// The cube on the on-screen table: how the fingers push it and hold it, where it lands,
// and the steps of a pick and place. Used by the lessons and the missions.
import type { Pose } from './arm.ts';
import { chain, ik, SIDE, type Point } from './kin.ts';
import { Fail, type Robot } from './robot.ts';
import type { ToScene } from './scene/worker.ts';

const H = SIDE / 2;
const FINGER = 1.6; // cm from the tip (the finger that doesn't move) to the middle of what it holds

// The fingers, measured on the 3D model in cm. d: along the hand (0 at the tip), then the
// side that touches the cube and the back. The moving finger is given at 0 % open.
const FIXED = [[-5, -0.3, -2.7], [-3, -0.3, -2], [-1, -0.1, -1.3], [0.9, 0, -0.7]];
const MOVING = [[-5, 1.4, 3.3], [-4, 1.2, 3], [-3, 1, 2.7], [-2, 0.8, 2.3], [-1, 0.4, 1.8], [0, 0.2, 1.3], [0.8, 0.2, 0.8]];
const HINGE = [-7.47, 2.9], WIDE = 0.8, AXIS = 0.79; // the hinge, half a finger's width, and how far the tip is from the axis it twists around

type V = [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const plus = (p: V, ...by: [V, number][]): V => by.reduce<V>((o, [v, k]) => [o[0] + v[0] * k, o[1] + v[1] * k, o[2] + v[2] * k], p);
/** The hand: its tip, and the directions along it, across it and from the fixed finger to the moving one. */
export function hand(q: Pose) {
  const rad = Math.PI / 180, t = chain(q).tip, b = q.shoulder_pan * rad, w = (q.shoulder_lift + q.elbow_flex + q.wrist_flex) * rad, r = q.wrist_roll * rad;
  const out: V = [Math.cos(b), -Math.sin(b), 0], left: V = [Math.sin(b), Math.cos(b), 0], up: V = [out[0] * Math.sin(w), out[1] * Math.sin(w), Math.cos(w)];
  const along = plus([0, 0, 0], [out, Math.cos(w)], [[0, 0, 1], -Math.sin(w)]);
  const close = plus([0, 0, 0], [up, Math.cos(r)], [left, Math.sin(r)]), side = plus([0, 0, 0], [left, Math.cos(r)], [up, -Math.sin(r)]);
  return { tip: plus([t.x, t.y, t.z], [up, AXIS], [close, -AXIS]), along, close, side };
}
/** The moving finger, opened: [d, touching side, d of the back, back]. */
function moving(open: number) {
  const a = open * 1.1 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const turn = (d: number, z: number) => { const x = d - HINGE[0], y = z - HINGE[1]; return [HINGE[0] + x * c - y * s, HINGE[1] + x * s + y * c]; };
  return MOVING.map(([d, inner, back]) => [...turn(d, inner), ...turn(d, back)]);
}
/** Free space between the fingers around depth `d`. */
export function gap(open: number, d: number) {
  const line = moving(open);
  let least = Infinity;
  for (let i = 1; i < line.length; i++) for (let k = 0; k <= 4; k++) {
    const x = line[i - 1][0] + (line[i][0] - line[i - 1][0]) * k / 4, y = line[i - 1][1] + (line[i][1] - line[i - 1][1]) * k / 4;
    if (Math.abs(x - d) <= H) least = Math.min(least, y);
  }
  return least;
}
/** How far the fingers are open when they touch a cube at depth `d`. */
function touching(d: number) { let o = 0; while (o < 60 && gap(o, d) < SIDE) o += 0.5; return o; }

/** What a student who steers by hand should do next. */
export type Hint = 'go' | 'open' | 'down' | 'close' | 'carry' | 'drop' | 'done';
export const HINTS: Record<Hint, string> = {
  go: '🎯 Bring the fingertips above the cube.', open: '👐 Open the fingers first.', down: '⬇️ You are above the cube. Go <b>down</b>.', close: '✅ The cube is between the fingers. Now <b>close</b>.',
  carry: '🤏 <b>You have it!</b> Lift it and bring it to the blue target.', drop: '👐 You are at the target. <b>Open</b> the fingers.', done: '🎉 The cube is on the target!',
};

export class Cube {
  at: Point = { x: 18, y: 9, z: H };
  target = { x: 18, y: -9 };
  held = false;
  good = false;
  hint: Hint = 'go';
  private grip = { d: 0, s: 0, open: 0 }; // where it sits in the hand
  private ready = false; // between the open fingers
  private send: (m: ToScene) => void;
  constructor(send: (m: ToScene) => void = () => {}) { this.send = send; }
  private show(jump = false) { this.send({ type: 'cube', at: this.held ? { d: this.grip.d, c: H, s: this.grip.s } : this.at, good: this.good, ready: this.ready, jump }); }
  put(x: number, y: number) {
    Object.assign(this, { at: { x, y, z: H }, held: false, ready: false });
    this.good = false;
    this.show(true);
  }
  aim(x: number, y: number) {
    this.target = { x, y };
    this.send({ type: 'pad', at: { x, y, z: 0 } });
    this.good = !this.held && this.on();
    this.show();
  }
  private on() { return Math.hypot(this.at.x - this.target.x, this.at.y - this.target.y) < 2; }
  /** Every new pose of the arm comes through here. Returns the pose to draw: the fingers stop at the cube they hold. */
  arm(q: Pose): Pose {
    const f = hand(q), before = JSON.stringify([this.at, this.good, this.ready]);
    if (this.held) {
      const [x, y, z] = plus(f.tip, [f.along, this.grip.d], [f.close, H], [f.side, this.grip.s]);
      this.at = { x, y, z: Math.max(H, z) };
      if (q.gripper <= this.grip.open + 3) {
        this.hint = this.on() ? 'drop' : 'carry';
        return { ...q, gripper: Math.max(q.gripper, this.grip.open) };
      }
      this.held = this.ready = false;
      this.good = this.on();
      this.show(); // it falls from where it is
      this.at = { ...this.at, z: H };
      this.hint = this.good ? 'done' : 'go';
      return q;
    }
    const see = () => { const v: V = [this.at.x - f.tip[0], this.at.y - f.tip[1], H - f.tip[2]]; return { d: dot(v, f.along), c: dot(v, f.close), s: dot(v, f.side) }; };
    let { d, c, s } = see();
    const room = gap(q.gripper, d), beside = Math.abs(s) < 2.1, deep = d > -4.5 && d < 1.2;
    if (this.ready && beside && deep && room <= SIDE) {
      this.held = true;
      this.good = this.ready = false;
      this.grip = { d, s: Math.max(-1, Math.min(1, s)), open: touching(d) };
      this.hint = 'carry';
      this.show();
      return { ...q, gripper: Math.max(q.gripper, this.grip.open) };
    }
    this.ready = beside && deep && room > SIDE && c > -0.7 && c < room + 0.7;
    const flat = Math.hypot(f.close[0], f.close[1]);
    if (this.ready && flat > 0.5) {
      // the finger that comes closer slides the cube along
      const by = (Math.max(H, Math.min(room - H, c)) - c) / flat ** 2;
      this.at = { ...this.at, x: this.at.x + f.close[0] * by, y: this.at.y + f.close[1] * by };
    } else this.push(q, f, beside && c > 0 && c < room && room > SIDE);
    if (Math.abs(this.at.x) + Math.abs(this.at.y) > 0) ({ d, c, s } = see());
    this.good = this.on();
    const wide = gap(Math.max(q.gripper, 45), 0);
    this.hint = this.good ? 'done' : this.ready ? 'close' : beside && d >= 1.2 && c > 0 && c < wide ? (room > SIDE && q.gripper > 25 ? 'down' : 'open') : 'go';
    if (JSON.stringify([this.at, this.good, this.ready]) !== before) this.show();
    return q;
  }
  /** Fingers never go through the cube: they push it away, the shortest way. A finger that lands on its edge slides it in between the two. */
  private push(q: Pose, f: ReturnType<typeof hand>, inwards: boolean) {
    const far = Math.hypot(this.at.x - f.tip[0], this.at.y - f.tip[1]);
    if (far > 14 || f.tip[2] > SIDE + 8) return;
    const solid = (rows: number[][]) => {
      const out: V[] = [];
      for (let i = 1; i < rows.length; i++) for (let k = 0; k <= 4; k++) {
        const [d0, c0, d1, c1] = rows[i].map((v, j) => rows[i - 1][j] + (v - rows[i - 1][j]) * k / 4);
        for (const m of [0, 0.5, 1]) for (const s of [-WIDE, 0, WIDE]) {
          const p = plus(f.tip, [f.along, d0 + (d1 - d0) * m], [f.close, c0 + (c1 - c0) * m], [f.side, s]);
          if (p[2] < SIDE) out.push(p);
        }
      }
      return out;
    };
    const one = solid(FIXED.map(([d, c, back]) => [d, c, d, back])), two = solid(moving(q.gripper));
    for (const points of [one, two, [...one, ...two]]) {
      const a = Math.atan2(this.at.y, this.at.x), u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]]; // the cube faces the base
      const at = points.map((p) => { const x = p[0] - this.at.x, y = p[1] - this.at.y; return [x * u[0] + y * u[1], x * v[0] + y * v[1]]; });
      if (!at.some(([x, y]) => Math.abs(x) < H - 0.05 && Math.abs(y) < H - 0.05)) continue;
      const ways = [[u, 0, 1], [u, 0, -1], [v, 1, 1], [v, 1, -1]] as [number[], number, number][];
      const cost = ([e, by]: [number[], number]) => Math.abs(by) + (inwards && points === one && (e[0] * f.close[0] + e[1] * f.close[1]) * by < 0.7 * Math.abs(by) ? 2 : 0);
      const [dir, by] = ways.map(([e, k, sign]) => {
        const near = at.filter((p) => Math.abs(p[1 - k]) < H);
        return [e, sign * (H + Math.max(...near.map((p) => p[k] * sign)))] as [number[], number];
      }).reduce((m, x) => (cost(x) < cost(m) ? x : m));
      this.at = { ...this.at, x: this.at.x + dir[0] * by, y: this.at.y + dir[1] * by };
    }
  }
}

/** Put the tip at a point; `tilt` 90 points the hand straight down, or as near to it as the arm can. */
export async function goTo(r: Robot, p: Point, seconds: number, signal: AbortSignal, tilt = 90, more: Partial<Pose> = {}) {
  const a = ik(p, tilt);
  if (!a) throw new Fail(`The arm can’t reach ${p.x.toFixed(0)} cm forward, ${p.y.toFixed(0)} cm left, ${p.z.toFixed(0)} cm up.`);
  await r.move({ ...a.q, ...more }, seconds, false, signal);
}
/** The place for the finger that doesn't move: next to the cube, on the side of the base. */
export function beside(x: number, y: number) {
  const k = 1 - FINGER / Math.hypot(x, y);
  return { x: x * k, y: y * k };
}
export const STEPS = ['Go above the cube', 'Go down', 'Close the gripper', 'Lift', 'Carry it across', 'Go down and let go', 'Move away'];
export async function pickAndPlace(r: Robot, cube: Cube, signal: AbortSignal, say: (step: number) => void = () => {}) {
  const from = beside(cube.at.x, cube.at.y), to = beside(cube.target.x, cube.target.y), high = 10;
  say(0); await goTo(r, { ...from, z: high }, 1.4, signal, 90, { gripper: 70, wrist_roll: 0 });
  say(1); await goTo(r, { ...from, z: 1.4 }, 1, signal);
  say(2); await r.move({ gripper: 18 }, 0.6, false, signal);
  say(3); await goTo(r, { ...from, z: high }, 0.9, signal);
  say(4); await goTo(r, { ...to, z: high }, 1.4, signal);
  say(5); await goTo(r, { ...to, z: 1.6 }, 1, signal);
  await r.move({ gripper: 70 }, 0.5, false, signal);
  say(6); await goTo(r, { ...to, z: high }, 0.8, signal);
}
