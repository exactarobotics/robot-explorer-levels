// The planar robot on the screen. A driver for the real one only needs the same functions.
import { Fail, smooth, Stopped } from '../robot.ts';
import { blocked, INFO, JOINTS, LIMITS, START, type Angles, type Joint } from './kin.ts';

const FASTEST = 240; // degrees per second

export class ScreenPlanar {
  q: Angles = { ...START };
  loose = true;
  onPose: (q: Angles) => void = () => {};

  set(part: Partial<Angles>) {
    this.q = { ...this.q, ...part };
    this.onPose(this.q);
  }
  private check(part: Partial<Angles>) {
    for (const j of Object.keys(part) as Joint[]) {
      const v = part[j]!, [lo, hi] = LIMITS[j];
      if (!Number.isFinite(v)) throw new Fail(`${INFO[j].name} did not get a number.`);
      if (v < lo - 0.01 || v > hi + 0.01) throw new Fail(`${INFO[j].name} can’t go to ${v.toFixed(0)}°. It turns from ${lo}° to ${hi}°.`);
    }
    const no = blocked(this.q, part);
    if (no) throw new Fail(no);
  }
  step(part: Partial<Angles>) {
    this.check(part);
    this.loose = false;
    this.set(part);
  }
  async move(part: Partial<Angles>, seconds: number, even: boolean, signal: AbortSignal) {
    this.check(part);
    this.loose = false;
    const from = { ...this.q }, moved = JOINTS.filter((j) => part[j] !== undefined);
    const T = Math.max(seconds, ...moved.map((j) => Math.abs(part[j]! - from[j]) / FASTEST), 0.001) * 1000, t0 = performance.now();
    for (;;) {
      if (signal.aborted) throw new Stopped();
      const t = Math.min(1, (performance.now() - t0) / T), s = even ? t : smooth(t);
      this.set(Object.fromEntries(moved.map((j) => [j, from[j] + (part[j]! - from[j]) * s])));
      if (t >= 1) return;
      await new Promise((r) => setTimeout(r, 16));
    }
  }
}
