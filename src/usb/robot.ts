// The SO-101 arm over USB, in the browser.
//
// Calibration: LeRobot's calibration writes each motor's homing
// offset and position limits into the motor itself, so the browser reads them
// straight from the arm. No file, no install.
import { MOTORS, MOTOR_INFO, type Motor } from '../arm.ts';
import { Bus } from './bus.ts';

export const RESOLUTION = 4095; // STS3215: 4096 steps per turn

export const idOf = (m: Motor) => MOTORS.indexOf(m) + 1;
export const NICE = (m: Motor) => `Motor ${MOTOR_INFO[m].n} · ${MOTOR_INFO[m].name}`;

/** A problem explained in plain words. */
export class Fail extends Error {}
/** The person pressed Stop. */
export class Stopped extends Error {}

export function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((res, rej) => {
    if (signal?.aborted) return rej(new Stopped());
    const t = setTimeout(res, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      rej(new Stopped());
    }, { once: true });
  });
}

export class WebArm {
  private ranges = {} as Record<Motor, [number, number]>;

  readonly bus: Bus;
  who: string;
  private constructor(bus: Bus, who: string) {
    this.bus = bus;
    this.who = who;
  }

  /** Checks that all six motors answer. */
  static async check(bus: Bus, who: string) {
    const missing: Motor[] = [];
    for (const m of MOTORS) if (!(await bus.ping(idOf(m)))) missing.push(m);
    if (missing.length === MOTORS.length) {
      throw new Fail(`No motors answered on this port. Check that the ${who}'s power supply is on and that you picked its USB port.`);
    }
    if (missing.length) {
      throw new Fail(`${missing.map(NICE).join(', ')} did not answer (motor ID ${missing.map(idOf).join(', ')}). Check its cable, and that its motor ID was set.`);
    }
  }

  /** Checks all six motors answer and reads their calibration. */
  static async open(bus: Bus, who: string) {
    const arm = new WebArm(bus, who);
    await WebArm.check(bus, who);
    let blank = 0;
    for (const m of MOTORS) {
      const lo = await bus.read(idOf(m), 'Min_Position_Limit');
      const hi = await bus.read(idOf(m), 'Max_Position_Limit');
      if (hi <= lo) throw new Fail(`${NICE(m)} has no usable calibration (limits ${lo}…${hi}). Calibrate the arm first.`);
      if (lo === 0 && hi === RESOLUTION) blank++;
      arm.ranges[m] = [lo, hi];
    }
    if (blank === MOTORS.length) {
      throw new Fail(`The ${who} is not calibrated yet: its motors still have the factory limits. Calibrate it once, then connect again.`);
    }
    return arm;
  }

  /** Tells this arm from every other one: the calibration in its motors. */
  async mark() {
    const out: number[] = [];
    for (const m of MOTORS) out.push(await this.bus.read(idOf(m), 'Homing_Offset'), ...this.ranges[m]);
    return out.join(' ');
  }

  // -- joint maths: raw steps <-> degrees (or % for the gripper) -------------
  limits(m: Motor): [number, number] {
    const [lo, hi] = this.ranges[m];
    if (m === 'gripper') return [0, 100];
    const mid = (lo + hi) / 2;
    return [((lo - mid) * 360) / RESOLUTION, ((hi - mid) * 360) / RESOLUTION];
  }
  toUnits(m: Motor, raw: number) {
    const [lo, hi] = this.ranges[m];
    if (m === 'gripper') return ((raw - lo) / Math.max(1, hi - lo)) * 100;
    return ((raw - (lo + hi) / 2) * 360) / RESOLUTION;
  }
  toRaw(m: Motor, v: number) {
    const [lo, hi] = this.ranges[m];
    const raw = m === 'gripper' ? lo + (v / 100) * (hi - lo) : (lo + hi) / 2 + (v * RESOLUTION) / 360;
    return Math.round(Math.min(hi, Math.max(lo, raw)));
  }

  // -- reading and writing ------------------------------------------------------
  async readRaw(motors: readonly Motor[] = MOTORS) {
    const out = {} as Record<Motor, number>;
    for (const m of motors) out[m] = await this.bus.read(idOf(m), 'Present_Position');
    return out;
  }
  async positions(motors: readonly Motor[] = MOTORS) {
    const raw = await this.readRaw(motors);
    const out = {} as Record<Motor, number>;
    for (const m of motors) out[m] = this.toUnits(m, raw[m]);
    return out;
  }
  /** Where one motor is right now, or null if it didn't answer quickly. */
  async peek(m: Motor) {
    const raw = await this.bus.peek(idOf(m), 'Present_Position');
    return raw === null ? null : this.toUnits(m, raw);
  }
  private writeRaw(raw: Partial<Record<Motor, number>>) {
    return this.bus.syncWrite('Goal_Position', new Map(Object.entries(raw).map(([m, v]) => [idOf(m as Motor), v!])));
  }
  /** Goal = where it is now, so nothing jumps. */
  async hold(motors: readonly Motor[] = MOTORS) {
    await this.writeRaw(await this.readRaw(motors));
  }
  async relax(motors: readonly Motor[] = MOTORS) {
    for (const m of motors) await this.bus.write(idOf(m), 'Torque_Enable', 0);
  }
  /** Is any motor holding? */
  async isStiff() {
    for (const m of MOTORS) if (await this.bus.read(idOf(m), 'Torque_Enable')) return true;
    return false;
  }
  /** Torque on, holding the current pose (no jump). */
  async stiffen(motors: readonly Motor[] = MOTORS) {
    await this.hold(motors);
    for (const m of motors) await this.bus.write(idOf(m), 'Torque_Enable', 1);
  }

  // -- moving -----------------------------------------------------------------
  /** Where the motors should be right now. Called many times a second during a move. */
  goal(q: Partial<Record<Motor, number>>) {
    return this.writeRaw(Object.fromEntries(Object.entries(q).map(([m, v]) => [m, this.toRaw(m as Motor, v!)])));
  }
}
