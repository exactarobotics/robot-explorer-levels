import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOME, MOTORS, type Pose } from '../src/arm.ts';
import { chain, ik } from '../src/kin.ts';
import { extraDepth, FLOOR, RealArm, ScreenArm, setExtraDepth, setUsualDepth, floorOf, TELEOP_DEEPER } from '../src/robot.ts';

const low = (q: Pose) => { const c = chain(q); return Math.min(c.tip.z, c.wrist.z - 2); };
const near: Pose = { ...HOME, ...ik({ x: 22, y: 0, z: 3 }, 80)!.q };
/** The motors, as far as RealArm needs them. */
function fake(start: Pose) {
  const web = { q: { ...start }, on: false, limits: (m: string) => (m === 'gripper' ? [0, 100] : [-100, 100]), positions: async () => ({ ...web.q }), stiffen: async () => { web.on = true; }, hold: async () => {}, relax: async () => { web.on = false; }, goal: async (to: Partial<Pose>) => { Object.assign(web.q, to); } };
  return { web, arm: new RealArm(web as any) };
}
test('small steps cannot creep into the table', async (t) => {
  const screen = new ScreenArm();
  screen.set(near);
  await assert.rejects(async () => { for (let i = 0; i < 300; i++) await screen.step({ shoulder_lift: screen.q.shoulder_lift + 0.3 }); }, /table/);
  assert.ok(low(screen.q) >= FLOOR - 1e-3, `${low(screen.q)}`);
  const { web, arm } = fake(near), real = performance.now;
  let clock = 0;
  performance.now = () => (clock += 20);
  t.after(() => { performance.now = real; });
  await assert.rejects(async () => { for (let i = 0; i < 3000; i++) await arm.nudge({ shoulder_lift: 95 }, 45); }, /table/);
  assert.ok(low(web.q) >= FLOOR - 1e-3, `${low(web.q)}`);
  const at = web.q.shoulder_lift; // and it comes out again
  await arm.nudge({ shoulder_lift: at - 20 }, 45);
  assert.ok(web.q.shoulder_lift < at);
});
test('a slider moves one joint slowly, to its limit and no further', async () => {
  const { web, arm } = fake(HOME), t0 = performance.now();
  let most = 0, before = 0, there = false;
  while (!there) { there = await arm.nudge({ shoulder_pan: 400 }, 45); most = Math.max(most, web.q.shoulder_pan - before); before = web.q.shoulder_pan; await new Promise((r) => setTimeout(r, 15)); }
  assert.ok(web.on && most <= 1.81 && Math.abs(web.q.shoulder_pan - 98) < 0.02, `${most} ${web.q.shoulder_pan}`);
  assert.ok(performance.now() - t0 > 2000);
  assert.deepEqual(MOTORS.filter((m) => web.q[m] !== HOME[m]), ['shoulder_pan']);
});
test('the real arm may go lower when asked, but only that far', async (t) => {
  t.after(() => setExtraDepth(null));
  setExtraDepth(500);
  assert.equal(extraDepth(), 0);
  setExtraDepth(3);
  const { web, arm } = fake(near), real = performance.now;
  let clock = 0;
  performance.now = () => (clock += 20);
  t.after(() => { performance.now = real; });
  await assert.rejects(async () => { for (let i = 0; i < 3000; i++) await arm.step({ shoulder_lift: web.q.shoulder_lift + 0.3 }); }, /table/);
  assert.ok(low(web.q) < FLOOR - 2 && low(web.q) >= FLOOR - 3 - 1e-3, `${low(web.q)}`);
  const screen = new ScreenArm(); // the arm on the screen keeps the usual limit
  screen.set(near);
  await assert.rejects(async () => { for (let i = 0; i < 300; i++) await screen.step({ shoulder_lift: screen.q.shoulder_lift + 0.3 }); }, /table/);
  assert.ok(low(screen.q) >= FLOOR - 1e-3);
});
test('teleoperation goes lower by itself, until a person chooses', (t) => {
  t.after(() => { setExtraDepth(null); setUsualDepth(0); });
  setExtraDepth(null);
  setUsualDepth(TELEOP_DEEPER);
  assert.equal(floorOf({ kind: 'real' }), FLOOR - TELEOP_DEEPER);
  assert.equal(floorOf({ kind: 'screen' }), FLOOR);
  setExtraDepth(0); // “Normal” is a choice too
  assert.equal(floorOf({ kind: 'real' }), FLOOR);
});
test('however fast it is asked to go, a real arm turns slowly and starts gently', async () => {
  for (const how of ['move', 'even', 'step', 'nudge'] as const) {
    const { web, arm } = fake({ ...HOME, shoulder_lift: -30 }), seen: [number, number][] = [], to = { shoulder_pan: 30 };
    const watch = setInterval(() => seen.push([performance.now(), web.q.shoulder_pan]), 5), t0 = performance.now(), from = web.q.shoulder_pan;
    if (how === 'move' || how === 'even') await arm.move(to, 0.1, how === 'even', new AbortController().signal);
    else while (performance.now() - t0 < 1500 && Math.abs(web.q.shoulder_pan - 30) > 0.1) { await arm[how](to); await new Promise((r) => setTimeout(r, 10)); }
    clearInterval(watch);
    // the fastest 200 ms of the trip
    let top = 0;
    for (const [t, v] of seen) { const b = seen.find((x) => x[0] >= t + 200); if (b) top = Math.max(top, (Math.abs(b[1] - v) / (b[0] - t)) * 1000); }
    assert.ok(top > 15 && top < 34, `${how}: ${top.toFixed(0)}° per second`);
    assert.ok(Math.abs(web.q.shoulder_pan - from) > 20);
    if (how !== 'even') { const early = seen.find((x) => x[0] >= t0 + 100)!; assert.ok(Math.abs(early[1] - from) < 1.8, `${how} starts with a jerk: ${early[1] - from}`); }
  }
});
