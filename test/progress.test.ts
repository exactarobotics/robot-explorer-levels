import assert from 'node:assert/strict';
import { test } from 'node:test';
import { both, changes, empty, merge, tidy } from '../src/progress.ts';

test('two computers: nothing earned is lost, and the side that changed something wins', () => {
  const base = { ...empty(), name: 'Ada', code: { 1: 'a', 2: 'b', 3: 'c' } };
  const here = { ...base, badges: { 1: 500 }, stars: { 3: 10 }, steps: { b1v: 5 }, code: { 1: 'a here', 2: 'b' } }; // changed 1, removed 3
  const there = { ...base, level: 3 as const, badges: { 1: 400, 2: 600 }, steps: { b1v: 9, b1t: 9 }, code: { 1: 'a', 2: 'b there', 3: 'c' } };
  const m = merge(base, here, there);
  assert.deepEqual(m, { level: 3, name: 'Ada', badges: { 1: 400, 2: 600 }, stars: { 3: 10 }, steps: { b1v: 5, b1t: 9 }, code: { 1: 'a here', 2: 'b there' } });
  assert.deepEqual(changes(there, m), [[['stars', '3'], 10], [['steps', 'b1v'], 5], [['code', '1'], 'a here'], [['code', '3'], undefined]]);
  assert.deepEqual(changes(m, m), []);
});
test('progress from before dates were kept still counts', () => {
  assert.deepEqual(both({ 1: true, 2: true }, { 2: 5, 3: true }), { 1: true, 2: 5, 3: true });
  assert.deepEqual(tidy({ level: 9, stars: null }), empty());
});
