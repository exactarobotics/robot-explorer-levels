import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bendOf, chain, fk, ik, inside, JOINTS, LINKS, reach } from '../src/planar/kin.ts';
import { QUIZ } from '../src/planar/quiz.ts';
import { keyOf, mine } from '../src/progress.ts';

test('forward kinematics: links end to end, turns add up', () => {
  assert.ok(Math.abs(fk({ base: 90, elbow: 0, wrist: 0 }).y - reach()) < 1e-9);
  const p = fk({ base: 0, elbow: 90, wrist: 0 });
  assert.ok(Math.abs(p.x - LINKS[0]) < 1e-9 && Math.abs(p.y - LINKS[1] - LINKS[2]) < 1e-9);
  assert.equal(chain({ base: 10, elbow: 20, wrist: 30 }).length, 4);
});
test('inverse kinematics puts the pen on the point, with the elbow on the side that was asked for', () => {
  let found = 0;
  for (let x = -30; x <= 30; x++) for (let y = 0; y <= 30; y++) for (const bend of ['left', 'right'] as const) {
    const q = ik({ x, y }, bend);
    if (!q) continue;
    found++;
    const p = fk(q);
    assert.ok(Math.hypot(p.x - x, p.y - y) < 1e-6 && inside(q), `${x}, ${y}`);
    assert.ok(Math.abs(q.elbow) < 1e-3 || bendOf(q) === bend);
  }
  assert.ok(found > 1500);
  assert.equal(ik({ x: 0, y: reach() + 0.1 }, 'left'), null);
});
test('the areas the missions draw in can be reached without a jump', () => {
  for (const y of [16, 20, 26]) {
    let last = ik({ x: -8, y }, 'left')!;
    for (let x = -8; x <= 8; x += 0.1) {
      const q = ik({ x, y }, 'left')!;
      assert.ok(q && JOINTS.every((j) => Math.abs(q[j] - last[j]) < 4), `${x}, ${y}`);
      last = q;
    }
  }
});
test('both robots count separately, and every quiz answer exists', () => {
  const d = { [keyOf('basic', 1)]: 5, [keyOf('basic', 2)]: 6, [keyOf('planar', 1)]: 7 };
  assert.equal(mine(d, 'basic'), 2);
  assert.equal(mine(d, 'planar'), 1);
  assert.ok(QUIZ.length === 6 && QUIZ.every((s) => s.length === 3 && s.every((q) => q.o[q.a])));
});
