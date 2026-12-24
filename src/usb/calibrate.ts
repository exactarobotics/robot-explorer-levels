// Calibration in the browser: the same procedure and result as LeRobot's
// `lerobot-calibrate` for the SO-101:
//   1. motors off, settings unlocked, offsets and limits back to factory values
//   2. arm in the middle pose: offset = position - 2047, so the middle reads 2047
//   3. every joint moved end to end: the lowest and highest positions are kept
//   4. the limits are written into the motors, checked, and locked again
// The motors remember it, so the missions and LeRobot both find it.
import { MOTORS, type Motor } from '../arm.ts';
import type { Bus } from './bus.ts';
import { Fail, idOf, NICE, RESOLUTION } from './robot.ts';

export const MIDDLE = 2047;
const LEAST = 100; // steps (about 9°): less means the joint was not moved
export type Kind = 'follower' | 'leader';
export type Steps = Record<Motor, number>;
export type Ranges = Record<Motor, { min: number; max: number; now: number }>;
export type Settings = Record<Motor, { offset: number; min: number; max: number }>;

export const degrees = (steps: number) => (steps * 360) / (RESOLUTION + 1);

/** About how far each joint of a normal SO-101 turns, in degrees. The leader's trigger moves less than a gripper. */
export const usual = (m: Motor, kind: Kind) =>
  ({ shoulder_pan: 220, shoulder_lift: 200, elbow_flex: 192, wrist_flex: 190, wrist_roll: 314, gripper: kind === 'leader' ? 45 : 110 })[m];

export async function readSettings(bus: Bus): Promise<Settings> {
  const out = {} as Settings;
  for (const m of MOTORS) {
    const id = idOf(m);
    out[m] = { offset: await bus.read(id, 'Homing_Offset'), min: await bus.read(id, 'Min_Position_Limit'), max: await bus.read(id, 'Max_Position_Limit') };
  }
  return out;
}
export const isCalibrated = (s: Settings) => MOTORS.every((m) => s[m].max > s[m].min) && !MOTORS.every((m) => s[m].min === 0 && s[m].max === RESOLUTION);

/** Step 1: motors off and back to factory offsets and limits. */
export async function reset(bus: Bus) {
  for (const m of MOTORS) await bus.write(idOf(m), 'Torque_Enable', 0);
  for (const m of MOTORS) {
    const id = idOf(m);
    await bus.write(id, 'Lock', 0);
    await bus.write(id, 'Operating_Mode', 0);
    await bus.write(id, 'Homing_Offset', 0);
    await bus.write(id, 'Min_Position_Limit', 0);
    await bus.write(id, 'Max_Position_Limit', RESOLUTION);
  }
}

/** Puts back what was in the motors before, for when the person cancels. */
export async function restore(bus: Bus, s: Settings) {
  for (const m of MOTORS) {
    const id = idOf(m);
    await bus.write(id, 'Lock', 0);
    await bus.write(id, 'Homing_Offset', s[m].offset);
    await bus.write(id, 'Min_Position_Limit', s[m].min);
    await bus.write(id, 'Max_Position_Limit', s[m].max);
    await bus.write(id, 'Lock', 1);
  }
}

/** Step 2: make the pose the arm is in now read as the middle. Can be repeated. */
export async function setMiddle(bus: Bus): Promise<Steps> {
  const offsets = {} as Steps;
  for (const m of MOTORS) {
    const id = idOf(m);
    await bus.write(id, 'Homing_Offset', 0);
    offsets[m] = Math.max(-2047, Math.min(2047, (await bus.read(id, 'Present_Position')) - MIDDLE));
    await bus.write(id, 'Homing_Offset', offsets[m]);
  }
  return offsets;
}

export async function readAll(bus: Bus): Promise<Steps> {
  const out = {} as Steps;
  for (const m of MOTORS) out[m] = await bus.read(idOf(m), 'Present_Position');
  return out;
}

/** Step 3: widen each joint's range with where it is now. */
export function grow(r: Ranges | null, now: Steps): Ranges {
  const next = {} as Ranges;
  for (const m of MOTORS) {
    const old = r?.[m];
    // A motor counts 0…4095 and then starts again. A hand can't turn it half a
    // turn between two reads, so a jump that big means the count ran over.
    if (now[m] < 0 || now[m] > RESOLUTION || (old && Math.abs(now[m] - old.now) > 2048)) {
      throw new Fail(`${NICE(m)} was too far from its middle when you set the middle pose, so its count ran over. Put every joint halfway again, then set the middle again.`);
    }
    next[m] = { now: now[m], min: Math.min(old?.min ?? now[m], now[m]), max: Math.max(old?.max ?? now[m], now[m]) };
  }
  return next;
}
export const swept = (r: Ranges, m: Motor) => degrees(r[m].max - r[m].min);
/** Joints that have hardly moved. */
export const unmoved = (r: Ranges | null) => MOTORS.filter((m) => !r || r[m].max - r[m].min < LEAST);
/** Joints that moved clearly less than usual, so probably not to both ends. */
export const short = (r: Ranges, kind: Kind) => MOTORS.filter((m) => swept(r, m) < usual(m, kind) * (EXACT.includes(m) ? 0.9 : 0.7));
/** The joints whose angles decide where the gripper is. 0° is halfway between their two ends, so a missed end shifts every angle. */
const EXACT: Motor[] = ['shoulder_pan', 'shoulder_lift', 'elbow_flex', 'wrist_flex'];
/** How far the middle pose was from halfway between the two ends, in degrees. */
export const aside = (r: Ranges, m: Motor) => Math.abs(degrees((r[m].min + r[m].max) / 2 - MIDDLE));
/** Joints where that is a lot: they missed an end, or the middle pose was not the middle. */
export const lopsided = (r: Ranges) => EXACT.filter((m) => aside(r, m) > 15);

/** Step 4: write the limits, check them, lock the settings. */
export async function finish(bus: Bus, r: Ranges) {
  const left = unmoved(r);
  if (left.length) throw new Fail(`Move ${left.map(NICE).join(', ')} from end to end first.`);
  for (const m of MOTORS) {
    const id = idOf(m);
    await bus.write(id, 'Lock', 0); // also when saving is tried again
    await bus.write(id, 'Min_Position_Limit', r[m].min);
    await bus.write(id, 'Max_Position_Limit', r[m].max);
    const lo = await bus.read(id, 'Min_Position_Limit'), hi = await bus.read(id, 'Max_Position_Limit');
    if (lo !== r[m].min || hi !== r[m].max) throw new Fail(`${NICE(m)} did not keep its limits. Try saving again.`);
    await bus.write(id, 'Lock', 1);
  }
}

/** The calibration file LeRobot keeps for an arm. */
export const lerobotFile = (offsets: Steps, r: Ranges) =>
  JSON.stringify(Object.fromEntries(MOTORS.map((m) => [m, { id: idOf(m), drive_mode: 0, homing_offset: offsets[m], range_min: r[m].min, range_max: r[m].max }])), null, 4);
