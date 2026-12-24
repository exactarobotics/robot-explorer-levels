import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chain, fk, ik, ikTilt } from '../src/kin.ts';

const zero = { shoulder_pan: 0, shoulder_lift: 0, elbow_flex: 0, wrist_flex: 0 };
const near = (a: number, b: number, d = 0.05) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`);

// Expected values: the official URDF, minus the base motor's axis (x 3.884 cm).
test('tip matches the official model', () => {
  for (const [q, x, y, z] of [
    [{}, 35.25, 0, 22.65],
    [{ shoulder_pan: 30 }, 30.53, -17.63, 22.65],
    [{ shoulder_lift: 30 }, 36.43, 0, 5.07],
    [{ elbow_flex: 30 }, 31.18, 0, 7.98],
    [{ wrist_flex: 30 }, 32.72, 0, 14.79],
  ] as const) {
    const p = fk({ ...zero, ...q });
    near(p.x, x); near(p.y, y); near(p.z, z);
  }
  near(chain(zero).elbow.z, 22.917);
});

test('angles for a point really reach it', () => {
  let found = 0;
  for (let x = 14; x <= 34; x += 4) for (let y = -20; y <= 20; y += 5) for (let z = 1; z <= 30; z += 4) {
    const r = ik({ x, y, z });
    if (!r) continue;
    found++;
    const p = fk(r.q);
    near(p.x, x, 1e-6); near(p.y, y, 1e-6); near(p.z, z, 1e-6);
  }
  assert.ok(found > 300, `only ${found} points reachable`);
});

test('too far has no answer, and the cube spots can be reached pointing down', () => {
  assert.equal(ik({ x: 60, y: 0, z: 10 }), null);
  for (const y of [9, -9]) {
    assert.ok(ikTilt({ x: 18, y, z: 1.2 }, 90));
    for (const z of [4, 7, 12, 16]) assert.ok(ik({ x: 18, y, z }, 90), `y ${y} z ${z}`);
  }
});
