// The cube is pushed, held and put down by fingers that never go through it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { HOME, type Pose } from '../src/arm.ts';
import { Cube, gap, hand } from '../src/cube.ts';
import { ik, SIDE } from '../src/kin.ts';

const START: Pose = { ...HOME, ...ik({ x: 18, y: 0, z: 14 }, 88)!.q, gripper: 80 };
/** Steers like the arrow buttons: small steps of the tip, or of the fingers. */
function pilot(cube: Cube) {
  let q = { ...START }, p = { x: 18, y: 0, z: 14 };
  const go = (to: Partial<typeof p>) => {
    const from = { ...p }, end = { ...p, ...to }, n = Math.ceil(Math.hypot(end.x - p.x, end.y - p.y, end.z - p.z) / 0.4) || 1;
    for (let i = 1; i <= n; i++) {
      p = { x: from.x + (end.x - from.x) * i / n, y: from.y + (end.y - from.y) * i / n, z: from.z + (end.z - from.z) * i / n };
      q = { ...q, ...ik(p, 88)!.q };
      cube.arm(q);
    }
  };
  const fingers = (to: number) => { let drawn = q; while (Math.abs(q.gripper - to) > 0.1) { q = { ...q, gripper: q.gripper + Math.max(-4, Math.min(4, to - q.gripper)) }; drawn = cube.arm(q); } return drawn; };
  return { go, fingers };
}
const near = (x: number, y: number, by: number) => { const k = 1 + by / Math.hypot(x, y); return { x: x * k, y: y * k }; };

test('a student can pick up the cube anywhere the mission puts it, also a little off, and bring it to the target', () => {
  for (const x of [15, 17, 20, 22, 24]) for (const y of [0, 4, 8, 12]) for (const off of [-3.2, -1.6, -0.4]) for (const aside of [-1.2, 0, 1.2]) {
    const cube = new Cube(), { go, fingers } = pilot(cube), about = `cube ${x},${y}, ${off} cm, aside ${aside}`;
    cube.aim(18, -9);
    cube.put(x, y);
    const at = near(x, y, off), r = Math.hypot(x, y);
    go({ x: at.x - (y / r) * aside, y: at.y + (x / r) * aside });
    go({ z: 1.4 });
    assert.equal(cube.hint, 'close', about);
    const drawn = fingers(0);
    assert.ok(cube.held, about);
    assert.ok(drawn.gripper > 14 && drawn.gripper < 24, `${about}: the fingers stop at the cube, ${drawn.gripper} %`);
    go({ z: 10 });
    assert.ok(cube.at.z > 8, `${about}: it comes along`);
    go(near(18, -9, -1.6));
    go({ z: 1.6 });
    fingers(60);
    assert.ok(cube.good && !cube.held, `${about}: on the target, at ${cube.at.x.toFixed(1)}, ${cube.at.y.toFixed(1)}`);
  }
});
test('fingers push the cube and are never inside it', () => {
  for (const open of [0, 30, 80]) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const cube = new Cube(), { go, fingers } = pilot(cube);
    cube.put(20, 0);
    go({ x: 20 - dx * 5, y: -dy * 6 });
    fingers(open);
    go({ z: 1.4 });
    const start = { ...cube.at };
    for (let i = 0; i <= 20; i++) {
      go({ x: 20 + dx * (i / 2 - 5), y: dy * (i / 2 - 6) });
      if (cube.held) break;
      const t = { x: 20 + dx * (i / 2 - 5), y: dy * (i / 2 - 6) };
      assert.ok(Math.max(Math.abs(cube.at.x - t.x), Math.abs(cube.at.y - t.y)) > SIDE / 2 - 0.7, `open ${open}, way ${dx},${dy}: the tip is in the cube`);
    }
    if (open === 0) assert.ok(Math.hypot(cube.at.x - start.x, cube.at.y - start.y) > 0.3, `way ${dx},${dy}: it moved`);
  }
});
test('closing beside the cube, or above it, does not pick it up', () => {
  for (const [x, y, z] of [[20, 6, 1.4], [18.4, 0, 6]]) {
    const cube = new Cube(), { go, fingers } = pilot(cube);
    cube.put(20, 0);
    go({ x, y });
    go({ z });
    fingers(0);
    assert.ok(!cube.held);
  }
});
test('the fingers open wider and wider, and the hand turns like the 3D model', () => {
  for (let o = 5; o <= 50; o += 5) assert.ok(gap(o, 0) > gap(o - 5, 0));
  const zero = { shoulder_pan: 0, shoulder_lift: 0, elbow_flex: 0, wrist_flex: 0, wrist_roll: 0, gripper: 0 }, f = hand(zero), g = hand({ ...zero, wrist_roll: 90 });
  assert.deepEqual([g.tip[1] - f.tip[1], g.tip[2] - f.tip[2]].map((v) => Number(v.toFixed(2))), [-0.79, 0.79]); // measured: -0.81, 0.77
  assert.deepEqual(g.close.map((v) => Math.round(v) + 0), [0, 1, 0]);
});
