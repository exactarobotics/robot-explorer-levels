import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backTo, count, finished, missionOpen, needed, nextStage, nextStep, stageDone, stageOpen, stepOpen, stepsOf, toWatch } from '../src/path.ts';
import { empty } from '../src/progress.ts';

test('one level from start to end, in order', () => {
  for (const t of ['basic', 'middle'] as const) {
    const p = empty(), L = t === 'basic' ? 'b' : 'i';
    for (let n = 0; n <= count(t); n++) {
      assert.equal(nextStage(p, t), n);
      assert.equal(finished(p, t), null);
      if (n < count(t)) assert.ok(!stageOpen(p, t, n + 1), `${t} ${n + 1} is locked`);
      const steps = stepsOf(t, n);
      steps.forEach((s, i) => {
        assert.equal(nextStep(p, t, n), s);
        steps.forEach((x, k) => assert.equal(stepOpen(p, t, n, x), k <= i, `${t} ${n} ${x} while at ${s}`));
        if (s === 'video') p.steps[`${L}${n}v`] = 1;
        else if (s === 'theory') p.steps[`${L}${n}t`] = 1;
        else if (s === 'quiz') p.badges[`${L}${n}`] = 1;
        else p.stars[`${L}${n}`] = 1;
      });
      assert.ok(stageDone(p, t, n));
    }
    assert.equal(nextStage(p, t), null);
    assert.equal(finished(p, t), 1);
  }
});
test('the last Intermediate stage has no mission, and the start has no quiz', () => {
  assert.deepEqual(stepsOf('middle', 12), ['video', 'theory', 'quiz']);
  assert.deepEqual(stepsOf('basic', 0), ['video', 'theory']);
});
test('what students did before there were steps stays open', () => {
  const p = { ...empty(), badges: { b1: 1, b3: true as const }, stars: { b1: 1, b4: 1 } };
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((n) => stageOpen(p, 'basic', n)), [true, true, true, true, false, false]);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((n) => missionOpen(p, 'basic', n)), [true, false, true, true, false, false]);
  assert.equal(nextStage(p, 'basic'), 2);
  assert.ok(!stageOpen(p, 'middle', 1)); // the other level has its own way
});
test('a teacher opens everything, and half the questions pass', () => {
  assert.ok(missionOpen(empty(), 'middle', 11, true) && stageOpen(empty(), 'basic', 6, true));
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
test('30 seconds of a video open the theory, and less for a shorter video', () => {
  assert.equal(toWatch(0, 60), 30);
  assert.equal(toWatch(29, 200), 1);
  assert.equal(toWatch(30, 60), 0);
  assert.equal(toWatch(18, 20), 0);
});
