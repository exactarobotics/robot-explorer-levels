// The cube on the on-screen table: when the gripper holds it, where it lands,
// and the steps of a pick and place. Used by the lessons and the missions.
import type { Pose } from './arm.ts';
import { chain, ik, type Point } from './kin.ts';
import { Fail, type Robot } from './robot.ts';
import type { ToScene } from './scene/worker.ts';

const CLOSED = 34; // % open: the jaws touch the cube
const FINGER = 1.6; // cm from the tip (the finger that doesn't move) to the middle of what it holds

export class Cube {
  at: Point = { x: 18, y: 9, z: 1.2 };
  target = { x: 18, y: -9 };
  held = false;
  good = false;
  private jaws = 100;
  private send: (m: ToScene) => void;
  constructor(send: (m: ToScene) => void = () => {}) { this.send = send; }
  private show() { this.send({ type: 'cube', at: this.held ? 'held' : this.at, good: this.good }); }
  put(x: number, y: number) {
    Object.assign(this, { at: { x, y, z: 1.2 }, held: false, good: false });
    this.show();
  }
  aim(x: number, y: number) {
    this.target = { x, y };
    this.send({ type: 'pad', at: { x, y, z: 0 } });
    this.good = !this.held && this.on();
    this.show();
  }
  private on() { return Math.hypot(this.at.x - this.target.x, this.at.y - this.target.y) < 2; }
  /** Every new pose of the arm comes through here. Returns the pose to draw: jaws stop at the cube they hold. */
  arm(q: Pose): Pose {
    const t = chain(q).tip, before = this.jaws;
    this.jaws = q.gripper;
    if (!this.held && before >= CLOSED && q.gripper < CLOSED && Math.hypot(t.x - this.at.x, t.y - this.at.y, t.z - this.at.z) < 2.6) {
      this.held = true;
      this.good = false;
      this.show();
    } else if (this.held && q.gripper > CLOSED + 4) {
      const k = 1 + FINGER / Math.hypot(t.x, t.y);
      this.held = false;
      this.at = { x: t.x * k, y: t.y * k, z: Math.max(1.2, t.z) };
      this.good = this.on();
      this.show();
      this.at = { ...this.at, z: 1.2 };
    }
    return this.held ? { ...q, gripper: Math.max(q.gripper, 22) } : q;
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
