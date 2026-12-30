// The real planar robot: three Feetech STS motors behind one USB port.
//
// Its setup (which motor is which joint, which way it turns, where 0° is and how
// far it may go) is shown to the page once by hand and kept in this browser.
// Nothing is changed inside the motors, so other programs for the robot still work.
import { BusError, type Bus } from '../usb/bus.ts';
import { Fail, sleep, Stopped } from '../usb/robot.ts';
import { TOP_SPEED } from '../speed.ts';
import { blocked, INFO, JOINTS, type Angles, type Joint } from './kin.ts';

const TURN = 4096; // steps in one turn
const PEAK = 1.875; // top speed of a smooth move compared with an even one
const BLOCKED = 25, PATIENCE = 500; // this many degrees behind for this many ms: something is in the way

type PerJoint<T> = Record<Joint, T>;
export interface Setup {
  id: PerJoint<number>;
  /** 1 if the motor counts up when the joint turns left, otherwise −1. */
  dir: PerJoint<number>;
  /** The motors' positions with the arm straight ahead: base 90°, elbow 0°, wrist 0°. */
  zero: PerJoint<number>;
  /** How far each joint was moved by hand, in degrees. */
  range: PerJoint<[number, number]>;
}
export const AHEAD: Angles = { base: 90, elbow: 0, wrist: 0 };
export const per = <T>(f: (j: Joint) => T) => Object.fromEntries(JOINTS.map((j) => [j, f(j)])) as PerJoint<T>;

/** The short way round from one motor position to another, in degrees. */
export const turned = (from: number, to: number) => (((((to - from + TURN / 2) % TURN) + TURN) % TURN) - TURN / 2) * (360 / TURN);
export const toAngle = (s: Pick<Setup, 'dir' | 'zero'>, j: Joint, raw: number) => AHEAD[j] + s.dir[j] * turned(s.zero[j], raw);
/** May be outside 0…4095: the motor can't be sent there. */
export const toRaw = (s: Setup, j: Joint, angle: number) => s.zero[j] + (s.dir[j] * (angle - AHEAD[j]) * TURN) / 360;

const KEY = 'robot-explorer.planar-setup';
export function loadSetup(): Setup | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Setup | null;
    return s && JOINTS.every((j) => s.id[j] > 0 && Math.abs(s.dir[j]) === 1 && Number.isFinite(s.zero[j]) && s.range[j][0] < s.range[j][1]) ? s : null;
  } catch { return null; }
}
export const saveSetup = (s: Setup) => localStorage.setItem(KEY, JSON.stringify(s));

/** Which motors answer here? Only asks, never changes anything. */
export async function find(bus: Bus, last = 20): Promise<number[]> {
  const ids: number[] = [];
  for (let id = 1; id <= last; id++) if ((await bus.peek(id, 'Present_Position')) !== null) ids.push(id);
  return ids;
}
/** Three motors of a kind this page can drive? If not, says what is there instead. */
export async function identify(bus: Bus, ids: number[]) {
  if (ids.length >= 5) throw new Fail(`${ids.length} motors answered. That looks like an SO-101 arm, not the planar robot. Choose the other USB port.`);
  for (const id of ids) {
    const model = await bus.read(id, 'Model_Number'), series = model & 255;
    if (series !== 9 && series !== 8) throw new Fail(`Motor ${id} answered, but it is a kind this page doesn’t know yet (model number ${model}${series === 5 ? ', probably Feetech SCS' : ''}). Please send this message to Exacta Robotics.`);
  }
  if (ids.length !== 3) throw new Fail(`${ids.length === 1 ? 'Only motor' : 'Only motors'} ${ids.join(' and ')} answered, but the planar robot has three. Check the cables between the joints. Two motors with the same ID also look like one.`);
}

export class RealPlanar {
  /** Where the robot was a moment ago. Kept fresh by `look`. */
  q: Angles = { ...AHEAD };
  private seen = 0;
  private stiff = false;
  /** `rate`: how fast it may go now. It grows from slow to TOP_SPEED. */
  private sent: { q: Angles; at: number; rate: number } | null = null;
  private late = 0;
  readonly bus: Bus;
  readonly setup: Setup;
  readonly limits: PerJoint<[number, number]>;
  private constructor(bus: Bus, setup: Setup, limits: PerJoint<[number, number]>) {
    this.bus = bus;
    this.setup = setup;
    this.limits = limits;
  }

  static async open(bus: Bus, setup: Setup) {
    const limits = {} as PerJoint<[number, number]>;
    for (const j of JOINTS) {
      const id = setup.id[j];
      if (await bus.read(id, 'Operating_Mode')) throw new Fail(`Motor ${id} (${INFO[j].name.toLowerCase()}) is set to turn like a wheel, not to go to an angle. Set its operating mode back to 0 with the program that changed it.`);
      // stay 2° inside the ends shown by hand, and inside what the motor itself allows
      const lo = await bus.read(id, 'Min_Position_Limit'), hi = await bus.read(id, 'Max_Position_Limit');
      const own = [lo, hi > lo ? hi : TURN - 1].map((raw) => AHEAD[j] + (setup.dir[j] * (raw - setup.zero[j]) * 360) / TURN).sort((a, b) => a - b);
      limits[j] = [Math.max(setup.range[j][0] + 2, own[0]), Math.min(setup.range[j][1] - 2, own[1])];
      if (limits[j][1] - limits[j][0] < 10) throw new Fail(`${INFO[j].name} can hardly move with this setup. Do the setup again.`);
    }
    const r = new RealPlanar(bus, setup, limits);
    await r.pose();
    r.stiff = true;
    for (const j of JOINTS) if (!(await bus.read(setup.id[j], 'Torque_Enable'))) r.stiff = false;
    return r;
  }
  get loose() { return !this.stiff; }

  async pose(): Promise<Angles> {
    const q = {} as Angles;
    for (const j of JOINTS) q[j] = toAngle(this.setup, j, await this.bus.read(this.setup.id[j], 'Present_Position'));
    this.q = q;
    this.seen = performance.now();
    return { ...q };
  }
  /** A quick look for the picture. Null if a motor did not answer in time. */
  async look(): Promise<Angles | null> {
    const q = {} as Angles;
    for (const j of JOINTS) {
      const raw = await this.bus.peek(this.setup.id[j], 'Present_Position');
      if (raw === null) return null;
      q[j] = toAngle(this.setup, j, raw);
    }
    this.q = q;
    this.seen = performance.now();
    return { ...q };
  }

  private async write(q: Angles) {
    await this.bus.syncWrite('Goal_Position', new Map(JOINTS.map((j) => [this.setup.id[j], Math.round(Math.max(0, Math.min(TURN - 1, toRaw(this.setup, j, q[j]))))])));
  }
  async relax() {
    this.stiff = false;
    this.sent = null;
    for (const j of JOINTS) await this.bus.write(this.setup.id[j], 'Torque_Enable', 0);
  }
  /** Motors on, exactly where they are. */
  async hold() {
    this.sent = null;
    const goal = new Map<number, number>();
    for (const j of JOINTS) goal.set(this.setup.id[j], ((await this.bus.read(this.setup.id[j], 'Present_Position')) + TURN) % TURN);
    await this.bus.syncWrite('Goal_Position', goal);
    if (!this.stiff) for (const j of JOINTS) await this.bus.write(this.setup.id[j], 'Torque_Enable', 1);
    this.stiff = true;
  }
  /** Before a movement: where is it, and can it start from there? */
  private async ready() {
    const now = await this.pose();
    for (const j of JOINTS) {
      const [lo, hi] = this.limits[j], raw = toRaw(this.setup, j, now[j]);
      // past the motor's own zero it would go the long way round
      if (raw < 0 || raw > TURN - 1 || now[j] < lo - 8 || now[j] > hi + 8) throw new Fail(`${INFO[j].name} is at ${Math.round(now[j])}°, outside its range. Loosen the motors and turn it back by hand, between ${Math.ceil(lo)}° and ${Math.floor(hi)}°.`);
    }
    if (!this.stiff) await this.hold();
    this.late = 0;
    return now;
  }
  /** The angles to go to, checked. A pose shown by hand may be right at the end of a joint. */
  private allowed(to: Partial<Angles>, from: Angles) {
    const q = { ...from };
    for (const j of Object.keys(to) as Joint[]) {
      const v = to[j]!, [lo, hi] = this.limits[j];
      if (!Number.isFinite(v)) throw new Fail(`${INFO[j].name} did not get a number.`);
      if (v < lo - 5 || v > hi + 5) throw new Fail(`On your robot, ${INFO[j].name.toLowerCase()} can’t go to ${v.toFixed(0)}°. It turns from ${Math.ceil(lo)}° to ${Math.floor(hi)}°.`);
      q[j] = Math.max(lo, Math.min(hi, v));
    }
    const no = blocked(from, q);
    if (no) throw new Fail(no);
    return q;
  }
  private async watch(goal: Angles) {
    const now = performance.now();
    const behind = now - this.seen < 250 && JOINTS.find((j) => Math.abs(goal[j] - this.q[j]) > BLOCKED);
    if (!behind) { this.late = 0; return; }
    this.late ||= now;
    if (now - this.late < PATIENCE) return;
    this.late = 0;
    await this.hold();
    throw new Fail(`${INFO[behind].name} can’t follow, so the robot stopped. Is something in the way, or is the power supply off?`);
  }

  async move(to: Partial<Angles>, seconds: number, even: boolean, signal: AbortSignal) {
    const from = await this.ready(), goal = this.allowed(to, from);
    const far = Math.max(...JOINTS.map((j) => Math.abs(goal[j] - from[j])));
    const T = Math.max(seconds, 0.1, (far * (even ? 1 : PEAK)) / TOP_SPEED) * 1000, t0 = performance.now();
    this.sent = null;
    try {
      for (;;) {
        if (signal.aborted) throw new Stopped();
        const s = Math.min(1, (performance.now() - t0) / T), k = even ? s : s * s * s * (10 - 15 * s + 6 * s * s);
        const q = per((j) => from[j] + (goal[j] - from[j]) * k);
        await this.write(q);
        await this.watch(q);
        if (s >= 1) return;
        await sleep(20, signal);
      }
    } catch (e) {
      if (e instanceof Stopped) await this.hold().catch(() => undefined);
      throw e;
    }
  }
  /** One small step of a continuous movement, never faster than the top speed. */
  async step(to: Partial<Angles>) {
    const now = performance.now(), going = this.sent && now - this.sent.at < 400 ? this.sent : null;
    const from = going ? going.q : await this.ready(), goal = this.allowed(to, from);
    const dt = going ? Math.min(0.1, (now - going.at) / 1000) : 0.02, rate = Math.min(TOP_SPEED, (going?.rate ?? 4) + 60 * dt), most = rate * dt;
    const q = per((j) => from[j] + Math.max(-most, Math.min(most, goal[j] - from[j])));
    this.sent = { q, at: now, rate };
    await this.write(q);
    await this.watch(q);
  }
}
export { BusError };
