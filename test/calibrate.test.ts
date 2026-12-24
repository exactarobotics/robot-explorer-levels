import assert from 'node:assert/strict';
import { test } from 'node:test';
import { poseOf } from '../src/arm.ts';
import { grow, lerobotFile, lopsided, short, unmoved } from '../src/usb/calibrate.ts';

const all = (v: number) => poseOf(() => v);

test('ranges grow, and joints that hardly moved are named', () => {
  let r = grow(null, all(2047));
  assert.equal(unmoved(r).length, 6);
  r = grow(r, { ...all(2047), shoulder_pan: 800 });
  r = grow(r, { ...all(2047), shoulder_pan: 2047 });
  r = grow(r, { ...all(2047), shoulder_pan: 3300 });
  assert.deepEqual(r.shoulder_pan, { now: 3300, min: 800, max: 3300 });
  assert.ok(!unmoved(r).includes('shoulder_pan') && !short(r, 'follower').includes('shoulder_pan'));
  r = grow(r, { ...all(2047), shoulder_pan: 3300, elbow_flex: 2400 });
  assert.ok(!unmoved(r).includes('elbow_flex') && short(r, 'follower').includes('elbow_flex'));
  assert.deepEqual(JSON.parse(lerobotFile(all(12), r)).shoulder_pan, { id: 1, drive_mode: 0, homing_offset: 12, range_min: 800, range_max: 3300 });
});

test('a count that runs over is caught', () => {
  const r = grow(null, { ...all(2047), wrist_roll: 4000 });
  assert.throws(() => grow(r, { ...all(2047), wrist_roll: 60 }), /ran over/);
  assert.throws(() => grow(r, { ...all(2047), wrist_roll: -20 }), /ran over/);
});

test('a missed end or a wrong middle pose is noticed', () => {
  const sweep = (lo: number, hi: number) => { const at = (v: number) => ({ ...all(2047), shoulder_lift: v }); return [2047, lo, 2047, hi].reduce((r, v) => grow(r, at(v)), null as ReturnType<typeof grow> | null)!; };
  const steps = (deg: number) => Math.round(2047 + (deg * 4096) / 360), bad = (lo: number, hi: number) => { const r = sweep(steps(lo), steps(hi)); return [short(r, 'follower').includes('shoulder_lift'), lopsided(r).includes('shoulder_lift')]; };
  assert.deepEqual(bad(-100, 100), [false, false]);
  assert.deepEqual(bad(-100, 40), [true, true]); // stopped by the table: this used to pass
  assert.deepEqual(bad(-150, 50), [false, true]); // the middle pose was 50° off
  assert.deepEqual(bad(-108, 92), [false, false]); // set by eye, close enough
});
