import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backTo, badges, count, finished, type Guide, join, levelPart, needed, nextStage, nextStep, stageDone, stagePart, type Step, stepPart, stepsOf, unseen } from '../src/path.ts';
import { empty, type Progress } from '../src/progress.ts';

const NOW = Date.UTC(2027, 0, 5); // after the locks were removed
const LETTER = { basic: 'b', middle: 'i' } as const;
/** Finishes one step. */
const finish = (p: Progress, t: Guide, n: number, s: Step) => {
  const k = `${LETTER[t]}${n}`;
  if (s === 'video' || s === 'theory') p.steps[k + s[0]] = NOW; else if (s === 'quiz') p.badges[k] = NOW; else p.stars[k] = NOW;
};
test('every step counts by itself, and all of them finish the level', () => {
  for (const t of ['basic', 'middle'] as const) {
    const p = empty();
    let steps = 0;
    assert.equal(levelPart(p, t).percent, 0);
    for (let n = 0; n <= count(t); n++) {
      assert.equal(nextStage(p, t), n);
      assert.equal(finished(p, t), null);
      const all = stepsOf(t, n);
      all.forEach((s, i) => {
        assert.equal(nextStep(p, t, n), s);
        assert.deepEqual(stagePart(p, t, n), { done: i, total: all.length, percent: Math.floor(i / all.length * 100) });
        finish(p, t, n, s);
        assert.equal(levelPart(p, t).done, ++steps);
      });
      assert.ok(stageDone(p, t, n));
      assert.equal(badges(p, t), n);
    }
    assert.equal(levelPart(p, t).percent, 100);
    assert.equal(nextStage(p, t), null);
    assert.equal(finished(p, t), NOW);
  }
});
test('steps in any order: a late one doesn’t tick the ones before', () => {
  const p = empty();
  finish(p, 'basic', 4, 'mission');
  finish(p, 'basic', 5, 'quiz');
  assert.deepEqual([0, 4, 5].map((n) => stagePart(p, 'basic', n).percent), [0, 25, 25]);
  assert.equal(nextStep(p, 'basic', 5), 'video');
  assert.deepEqual([stepPart(p, 'basic', 'mission').done, stepPart(p, 'basic', 'mission').total], [1, 6]);
  assert.deepEqual([stepPart(p, 'middle', 'mission').total, stepPart(p, 'middle', 'video').total], [11, 13]);
  assert.equal(badges(p, 'basic'), 0);
  // all but one step: never 100 %, and no certificate of completion
  for (let n = 0; n <= 6; n++) for (const s of stepsOf('basic', n)) if (n !== 3 || s !== 'theory') finish(p, 'basic', n, s);
  assert.ok(levelPart(p, 'basic').percent < 100);
  assert.equal(finished(p, 'basic'), null);
});
test('the last Intermediate stage has no mission, and the start has no quiz', () => {
  assert.deepEqual(stepsOf('middle', 12), ['video', 'theory', 'quiz']);
  assert.deepEqual(stepsOf('basic', 0), ['video', 'theory']);
});
test('what students did while steps opened one after the other stays good', () => {
  const p = { ...empty(), badges: { b1: 1, b3: true as const }, stars: { b1: 1, b4: 1 } };
  assert.deepEqual([0, 1, 2, 3, 4].map((n) => stagePart(p, 'basic', n).percent), [100, 100, 0, 75, 25]);
  assert.equal(nextStage(p, 'basic'), 2);
  assert.equal(levelPart(p, 'middle').done, 0); // the other level has its own way
});
test('half the questions pass', () => {
  assert.deepEqual([4, 5, 6].map(needed), [2, 3, 3]);
});
test('after signing in only pages of this site are opened', () => {
  const here = 'https://a.io/site/account.html?next=x';
  assert.equal(backTo('./?stage=3&step=quiz', here), 'https://a.io/site/?stage=3&step=quiz');
  assert.equal(backTo('missions.html?m=b2', here), 'https://a.io/site/missions.html?m=b2');
  for (const bad of [null, '', 'https://evil.io/site/', '//evil.io', 'javascript:alert(1)', '../other/', '/', 'account.html?next=x']) assert.equal(backTo(bad, here), null);
});
test('the planar certificate needs its six badges, and shows the day of the last one', () => {
  const badges: Record<string, number> = { p1: 5, p2: 9, p3: 7, p4: 1, p5: 1, b1: 99 };
  assert.equal(finished({ ...empty(), badges }, 'planar'), null);
  assert.equal(finished({ ...empty(), badges: { ...badges, p6: 8 } }, 'planar'), 9);
});
test('a video is watched when all of it was played, in any order', () => {
  assert.deepEqual(unseen([], 60), [[0, 60]]);
  assert.deepEqual(unseen([[0, 30]], 60), [[30, 60]]);
  assert.deepEqual(unseen([[0, 10], [58, 60]], 60), [[10, 58]]); // skipped to the end
  assert.deepEqual(unseen([[40, 60], [0, 20.2], [20, 40.3]], 60), []);
  assert.deepEqual(unseen([[0.2, 59.7]], 60), []); // players are not exact at the edges
  assert.deepEqual(join([[5, 9], [0, 5.2], [20, 21]]), [[0, 9], [20, 21]]);
});
