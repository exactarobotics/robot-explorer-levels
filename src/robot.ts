// One robot, two kinds: the arm on the screen and the real SO-101 on USB.
// Lessons and missions talk to either through the same few methods.
import { HOME, MOTORS, MOTOR_INFO, poseOf, type Motor, type Pose } from './arm.ts';
import { TOP_SPEED } from './speed.ts';
import { because, FLOOR, hits, turn } from './safe.ts';
import { Bus, BusError, serialTransport } from './usb/bus.ts';
import { checksum, INSTR, packet, parseStatus } from './usb/protocol.ts';
import { Fail, idOf, sleep, Stopped, WebArm } from './usb/robot.ts';

export { Fail, FLOOR, Stopped, sleep };

const HZ = 50;
/** How gently it speeds up and slows down (° per second, every second). */
const GENTLE = 60, CREEP = 4;
/** How many cm lower than that the real arm may be sent. The height is worked out from the joint angles, so an arm
 *  that is calibrated a little off, or stands higher than its board, can look lower than it is. Kept on this computer. */
export const DEEPER = [0, 3, 6, 10] as const;
const KEY = 'so101-deeper';
/** With a real leader a person drives by hand and sees the table, and the leader's own table stops their hand. */
export const TELEOP_DEEPER = 6;
let deeper: number | null = null, usualDepth = 0; // null: nobody has chosen, so the mission decides
try { deeper = DEEPER.find((d) => String(d) === localStorage.getItem(KEY)) ?? null; } catch { /* no storage: the usual limit */ }
export const extraDepth = () => deeper ?? usualDepth;
export const depthChosen = () => deeper !== null;
/** What the mission uses until a person chooses. */
export function setUsualDepth(cm: number) { usualDepth = cm; }
export function setExtraDepth(cm: number | null) {
  deeper = DEEPER.find((d) => d === cm) ?? null;
  try { if (deeper !== null) localStorage.setItem(KEY, String(deeper)); else localStorage.removeItem(KEY); } catch { /* lasts until the page closes */ }
}
/** The lowest height for this robot. The arm on the screen always keeps the usual one. */
export const floorOf = (r: Pick<Robot, 'kind'>) => (r.kind === 'real' ? FLOOR - extraDepth() : FLOOR);

export const smooth = (s: number) => s * s * s * (10 - 15 * s + 6 * s * s); // minimum jerk
const PEAK = 1.875; // its top speed compared with constant speed

export interface Robot {
  kind: 'screen' | 'real';
  limits(m: Motor): [number, number];
  pose(): Promise<Pose>;
  /** Go to some angles in `seconds` (the real arm takes longer if that is too fast). */
  move(to: Partial<Pose>, seconds: number, even: boolean, signal: AbortSignal): Promise<void>;
  /** One step of a continuous movement: call it many times a second. */
  step(to: Partial<Pose>): Promise<void>;
  /** Motors off: the arm can be moved by hand. */
  relax(): Promise<void>;
  /** Motors on, staying where it is. */
  hold(): Promise<void>;
  /** Send bytes to the motors and return the answer (empty if none). */
  talk(bytes: number[]): Promise<number[]>;
}

/** Stops a program before the arm is sent past a joint's end or into the table.
 *  Pass `step` for one of many small steps: those may never go lower than `from` near the table, or they would creep into it. */
export function guard(r: Robot, from: Pose, to: Partial<Pose>, step = false) {
  ends(r, to);
  const near = hits(from, to, floorOf(r), r.kind === 'real', step ? 0 : 0.5);
  if (near === 'table') throw new Fail('That move would push the arm into the table. Go higher first, or choose a point above the table.');
  if (near) throw new Fail(`On this move ${because(near)}. Raise the shoulder or stretch the elbow first.`);
}
/** Is every angle inside its joint's own range? */
function ends(r: Robot, to: Partial<Pose>) {
  for (const m of MOTORS) {
    const v = to[m];
    if (v === undefined) continue;
    if (!Number.isFinite(v)) throw new Fail(`${MOTOR_INFO[m].key} needs a number, not ${v}.`);
    const [lo, hi] = r.limits(m);
    if (v < lo - 0.05 || v > hi + 0.05) throw new Fail(`${MOTOR_INFO[m].key} can’t go to ${Math.round(v)}. It can go from ${Math.ceil(lo)} to ${Math.floor(hi)}.`);
  }
}
// ---------------------------------------------------------------------------
export class ScreenArm implements Robot {
  kind = 'screen' as const;
  q: Pose = { ...HOME };
  loose = true;
  onPose: (q: Pose) => void = () => {};
  limits(m: Motor) { return MOTOR_INFO[m].range; }
  async pose() { return { ...this.q }; }
  set(q: Partial<Pose>) {
    this.q = { ...this.q, ...q };
    this.onPose(this.q);
  }
  async move(to: Partial<Pose>, seconds: number, even: boolean, signal: AbortSignal) {
    const from = { ...this.q };
    guard(this, from, to);
    this.loose = false;
    const t0 = performance.now();
    for (;;) {
      const s = seconds > 0 ? Math.min(1, (performance.now() - t0) / 1000 / seconds) : 1;
      const k = even ? s : smooth(s);
      this.set(Object.fromEntries((Object.keys(to) as Motor[]).map((m) => [m, from[m] + (to[m]! - from[m]) * k])));
      if (s >= 1) return;
      await sleep(1000 / HZ, signal);
    }
  }
  async step(to: Partial<Pose>) {
    guard(this, this.q, to, true);
    this.loose = false;
    this.set(to);
  }
  /** A slider turns one joint. It stops where the arm would hit something, and says what. */
  slide(m: Motor, v: number) {
    const r = turn(this.q, m, v);
    this.set({ [m]: r.v });
    return r;
  }
  async relax() { this.loose = true; }
  async hold() { this.loose = false; }
  async talk(bytes: number[]) {
    const [a, b, id, len, instr, addr, size] = bytes;
    if (a !== 0xff || b !== 0xff || id < 1 || id > 6 || bytes.length !== len + 4) return [];
    if (checksum(bytes, 2, bytes.length - 1) !== bytes[bytes.length - 1]) return [];
    let data: number[] = [];
    if (instr === INSTR.READ) {
      const m = MOTORS[id - 1];
      const steps = Math.round(2048 + (this.q[m] * 4096) / 360);
      const memory: Record<number, number> = { 5: id, 40: this.loose ? 0 : 1, 56: steps & 255, 57: steps >> 8, 62: 74, 63: 29 + id };
      data = Array.from({ length: size }, (_, i) => memory[addr + i] ?? 0);
    } else if (instr !== INSTR.PING) return [];
    return [...packet(id, 0, data)];
  }
}

// ---------------------------------------------------------------------------
export class RealArm implements Robot {
  kind = 'real' as const;
  private stiff = false;
  /** `rate`: how fast it may go now. It grows from slow to TOP_SPEED. */
  private sent: { q: Pose; at: number; rate: number } | null = null;
  readonly web: WebArm;
  constructor(web: WebArm) { this.web = web; }

  limits(m: Motor): [number, number] {
    const [lo, hi] = this.web.limits(m);
    return [lo + 2, hi - 2];
  }
  async pose() { return this.web.positions(); }

  /** A pose set by hand can be right at a joint's end. Ask for the nearest one the motors may hold. */
  private inside(to: Partial<Pose>) {
    return Object.fromEntries((Object.keys(to) as Motor[]).map((m) => {
      const v = to[m]!, [lo, hi] = this.limits(m), [a, b] = this.web.limits(m);
      return [m, v < lo && v >= a - 5 ? lo : v > hi && v <= b + 5 ? hi : v];
    })) as Partial<Pose>;
  }
  private async ready(): Promise<Pose> {
    const now = await this.web.positions();
    if (!this.stiff) {
      await this.web.stiffen();
      this.stiff = true;
    }
    return now;
  }
  async move(to: Partial<Pose>, seconds: number, even: boolean, signal: AbortSignal) {
    const from = await this.ready();
    to = this.inside(to);
    guard(this, from, to);
    const ms = Object.keys(to) as Motor[];
    const far = Math.max(0, ...ms.map((m) => Math.abs(to[m]! - from[m])));
    const T = Math.max(seconds, 0.1, (far * (even ? 1 : PEAK)) / TOP_SPEED);
    const t0 = performance.now();
    try {
      for (;;) {
        if (signal.aborted) throw new Stopped();
        const s = Math.min(1, (performance.now() - t0) / 1000 / T), k = even ? s : smooth(s);
        await this.web.goal(Object.fromEntries(ms.map((m) => [m, from[m] + (to[m]! - from[m]) * k])));
        if (s >= 1) break;
        await sleep(1000 / HZ, signal);
      }
      this.sent = null;
    } catch (e) {
      this.sent = null;
      if (e instanceof Stopped) await this.web.hold().catch(() => undefined);
      throw e;
    }
  }
  async step(to: Partial<Pose>) {
    const now = performance.now();
    if (this.sent && now - this.sent.at >= 400) this.sent = null; // it starts slowly again
    const from = this.sent?.q ?? await this.ready();
    to = this.inside(to);
    ends(this, to);
    // never faster than TOP_SPEED: a sudden big step becomes many small ones
    const { most, rate } = this.pace(now, Math.max(0, ...(Object.keys(to) as Motor[]).map((m) => Math.abs(to[m]! - from[m]))));
    const q = poseOf((m) => (to[m] === undefined ? from[m] : from[m] + Math.max(-most, Math.min(most, to[m]! - from[m]))));
    guard(this, from, q, true);
    this.sent = { q, at: now, rate };
    await this.web.goal(q);
  }
  /** How far a joint may turn in this small step: it starts slowly. */
  private pace(now: number, far: number, top = TOP_SPEED) {
    const dt = this.sent ? Math.min(0.1, (now - this.sent.at) / 1000) : 1 / HZ;
    const rate = far < 0.05 ? CREEP : Math.min(top, (this.sent?.rate ?? CREEP) + GENTLE * dt);
    return { most: rate * dt, rate };
  }
  /** A little closer to `to`, for the sliders. Resolves true when the motors have been sent all the way. */
  async nudge(to: Partial<Pose>, speed = TOP_SPEED) {
    const from = this.sent?.q ?? await this.ready(), now = performance.now();
    const left = Math.max(0, ...(Object.keys(to) as Motor[]).map((m) => { const [lo, hi] = this.limits(m); return Math.abs(Math.max(lo, Math.min(hi, to[m]!)) - from[m]); }));
    // it also slows down before it gets there
    const { most, rate } = this.pace(now, left, Math.min(speed, TOP_SPEED, Math.max(CREEP, Math.sqrt(2 * GENTLE * left))));
    const q = poseOf((m) => {
      if (to[m] === undefined) return from[m];
      const [lo, hi] = this.limits(m), goal = Math.max(lo, Math.min(hi, to[m]!));
      return from[m] + Math.max(-most, Math.min(most, goal - from[m]));
    });
    const near = hits(from, q, floorOf(this), true);
    if (near) throw new Fail(near === 'table' ? 'The table is in the way. Lift the arm with another joint first.' : `Further, and ${because(near)}. Move another joint first.`);
    this.sent = { q, at: now, rate };
    await this.web.goal(q);
    return (Object.keys(to) as Motor[]).every((m) => { const [lo, hi] = this.limits(m); return Math.abs(Math.max(lo, Math.min(hi, to[m]!)) - q[m]) < 0.01; });
  }
  async relax() {
    this.stiff = false;
    this.sent = null;
    await this.web.relax();
  }
  async hold() {
    this.sent = null;
    if (this.stiff) await this.web.hold();
    else await this.web.stiffen();
    this.stiff = true;
  }
  async talk(bytes: number[]) {
    // Lessons may ask the motors anything, but never change their settings.
    if (bytes.length > 4 && bytes[4] !== INSTR.PING && bytes[4] !== INSTR.READ) throw new Fail('On the real arm this mission can only use PING (1) and READ (2).');
    return this.web.bus.talk(bytes);
  }
}

// ---------------------------------------------------------------------------
export type Link = { state: 'off' | 'connecting' | 'ready' | 'error'; error?: string };

// ---- arms this tab has used: every page connects them again without asking ----
interface Known { mark: string; usb: string }
const ARMS = 'robot-explorer-levels.arms';
/** The kind of USB chip, as the browser tells it. Saves opening ports of other devices. */
export const chip = (port: SerialPort) => { const i = port.getInfo(); return `${i.usbVendorId}:${i.usbProductId}`; };
const known = (): Record<string, Known> => { try { return JSON.parse(sessionStorage.getItem(ARMS) ?? '{}') ?? {}; } catch { return {}; } };
const keepKnown = (k: Record<string, Known>) => { try { sessionStorage.setItem(ARMS, JSON.stringify(k)); } catch { /* it asks again on the next page */ } };
export async function remember(who: string, web: WebArm, port: SerialPort) {
  const mark = await web.mark().catch(() => null), all = known();
  if (!mark) return;
  // an arm has one job: the leader of before can be the follower now
  for (const k of Object.keys(all)) if (all[k].mark === mark) delete all[k];
  keepKnown({ ...all, [who]: { mark, usb: chip(port) } });
}
const forget = (who: string) => { const all = known(); delete all[who]; keepKnown(all); };
/** The page before may still be letting go of the port. */
export async function reopen(port: SerialPort) {
  for (let i = 0; ; i++) {
    try { return await serialTransport(port); } catch (e) { if (i === 4) throw e; }
    await sleep(300);
  }
}
/** Connects the arms that were connected on the page before. Quiet if they are gone: then the page asks as usual. */
export async function resume(links: Usb[]) {
  const all = known(), want = new Set(links.filter((l) => l.supported && l.link.state === 'off' && all[l.who]));
  if (!want.size) return;
  want.forEach((l) => l.look(true));
  for (const port of await navigator.serial!.getPorts().catch(() => [])) {
    if (!want.size) break;
    if (![...want].some((l) => all[l.who].usb === chip(port))) continue;
    let bus: Bus | null = null;
    try {
      bus = new Bus(await reopen(port));
      const web = await WebArm.open(bus, 'arm'), mark = await web.mark();
      const link = [...want].find((l) => all[l.who].mark === mark);
      if (!link) { await bus.close(); continue; }
      want.delete(link);
      link.take(web, port);
    } catch {
      await bus?.close().catch(() => undefined);
    }
  }
  want.forEach((l) => l.look(false));
}

/** A real arm on this page, if one is connected. */
export class Usb extends EventTarget {
  link: Link = { state: 'off' };
  arm: RealArm | null = null;
  /** Where the arm is plugged in. */
  port: SerialPort | null = null;
  readonly supported = !!navigator.serial && window.isSecureContext;
  readonly who: string;
  constructor(who: string) {
    super();
    this.who = who;
  }

  private set(link: Link, arm: RealArm | null) {
    this.link = link;
    this.arm = arm;
    if (!arm) this.port = null;
    this.dispatchEvent(new Event('change'));
  }

  /** Looking for the arm of the page before, or giving up. */
  look(on: boolean) { this.set({ state: on ? 'connecting' : 'off' }, null); }
  take(web: WebArm, port: SerialPort) {
    web.who = this.who;
    web.bus.closedBy(() => this.set({ state: 'error', error: `The USB cable came out or the ${this.who} lost power. Connect again.` }, null));
    this.port = port;
    this.set({ state: 'ready' }, new RealArm(web));
  }

  async connect(port: SerialPort) {
    if (!this.supported || this.link.state === 'connecting' || this.arm) return;
    this.set({ state: 'connecting' }, null);
    let bus: Bus | null = null;
    try {
      bus = new Bus(await serialTransport(port));
      const web = await WebArm.open(bus, this.who);
      await remember(this.who, web, port);
      this.take(web, port);
    } catch (e) {
      await bus?.close().catch(() => undefined);
      this.set({ state: 'error', error: explain(e) }, null);
    }
  }
  /** Leaves the motors as they are, so a raised arm does not drop. */
  async disconnect() {
    const arm = this.arm;
    forget(this.who);
    this.set({ state: 'off' }, null);
    await arm?.web.bus.close().catch(() => undefined);
  }
}

export function explain(e: unknown) {
  if (e instanceof Fail || e instanceof BusError) return e.message;
  const msg = e instanceof Error ? e.message : String(e);
  if (/open|denied|Network|Security/i.test(msg)) return 'The browser could not open that port. Close other programs or tabs that use the arm. On Ubuntu, run this once and try again: sudo chmod 666 /dev/ttyACM*';
  return msg;
}

/** The arm that moves. */
export const usb = new Usb('arm');
/** The leader arm, moved by hand in the teleoperation mission. */
export const leaderUsb = new Usb('leader arm');

/** Watches a real arm for the 3D picture and the graphs. Short reads, one at a time, so a move is never held up. */
export function follow(onPose: (q: Pose) => void, from = usb) {
  let on = true;
  (async () => {
    const q: Partial<Pose> = {};
    while (on) {
      const arm = from.arm;
      let missed = !arm;
      for (const m of MOTORS) {
        if (!on || missed) break;
        const v = await arm!.web.peek(m).catch(() => null);
        if (v === null) missed = true;
        else q[m] = v;
      }
      if (on && !missed) onPose(q as Pose);
      await new Promise((r) => setTimeout(r, missed ? 700 : 20));
    }
  })();
  return () => { on = false; };
}

export { parseStatus, idOf };
