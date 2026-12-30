import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOME, MOTOR_INFO, MOTORS, type Pose } from '../src/arm.ts';
import { clash, free as freePlanar, JOINTS, LIMITS, START, turn as turnPlanar } from '../src/planar/kin.ts';
import { free, hits, room, turn } from '../src/safe.ts';

const pose = (pan: number, lift: number, elbow: number, wrist: number, roll = 0, gripper = 20): Pose => ({ shoulder_pan: pan, shoulder_lift: lift, elbow_flex: elbow, wrist_flex: wrist, wrist_roll: roll, gripper });
let seed = 7;
const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const within = (lo: number, hi: number) => Math.round(lo + any() * (hi - lo));

test('poses inside the table or the robot itself are not allowed', () => {
  assert.ok(room(HOME).left > 0);
  assert.ok(room(pose(0, 0, 0, 0)).left > 0);
  assert.ok(room(pose(-64, -52, 96, 53)).left < -2); // the hand is in the base and under the table
  assert.ok(room(pose(-20, -20, 95, 95)).left < 0);
  assert.ok(room(pose(0, 60, 60, 0)).left < 0);
});
test('whatever the sliders do, the arm on the screen never gets into itself or the table', () => {
  let q: Pose = { ...HOME }, stops = 0;
  for (let i = 0; i < 1500; i++) {
    const m = MOTORS[Math.floor(any() * 6)], [lo, hi] = MOTOR_INFO[m].range, want = within(lo, hi), r = turn(q, m, want), [a, b] = free(q, m);
    assert.ok(r.v >= a && r.v <= b, `${m}: the green part must contain ${r.v}`);
    assert.equal(r.near === null, r.v === want);
    q = { ...q, [m]: r.v };
    if (r.near) stops++;
    assert.ok(room(q).left >= 0, JSON.stringify(q));
  }
  assert.ok(stops > 100);
});
test('an arm that is already too close can only get out', () => {
  const low = pose(0, 40, 60, -20), r = room(low);
  assert.ok(r.left < 0);
  assert.equal(hits(low, { shoulder_lift: -20 }), null);
  assert.ok(hits(low, { shoulder_lift: 60 }));
  // the resting pose of a real arm is no trap
  assert.equal(hits(pose(0, -100, 96, 70, 0, 0), { shoulder_lift: -40, elbow_flex: 20 }, -100, true), null);
});
test('the planar robot stays on its mat and never folds into itself', () => {
  assert.equal(clash(START), null);
  let q = { ...START };
  for (let i = 0; i < 1500; i++) {
    const j = JOINTS[Math.floor(any() * 3)], [a, b] = freePlanar(q, j), r = turnPlanar(q, j, within(...LIMITS[j]));
    assert.ok(r.v >= a && r.v <= b);
    q = { ...q, [j]: r.v };
    assert.equal(clash(q), null, JSON.stringify(q));
  }
});
