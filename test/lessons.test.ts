import assert from 'node:assert/strict';
import { test } from 'node:test';
import { basic } from '../src/levels/basic.ts';
import { middle } from '../src/levels/middle.ts';
import { STAGES } from '../src/levels/names.ts';
import { QUIZ } from '../src/planar/quiz.ts';
import { PARAMS } from '../src/missions/params.ts';
import { existsSync } from 'node:fs';
import { source, VIDEOS } from '../src/videos.ts';

test('the length of an answer doesn’t give away the right one', () => {
  const all = [...basic.stages, ...middle.stages].flatMap((s) => s.quiz).concat(QUIZ.flat()).filter((q) => Math.max(...q.o.map((o) => o.length)) > 8); // numbers are short anyway
  let longest = 0;
  for (const q of all) {
    const right = q.o[q.a].length, others = q.o.filter((_, i) => i !== q.a).map((o) => o.length);
    if (right > Math.max(...others)) longest++;
    assert.ok(right <= Math.max(...others) * 1.25 + 1, `“${q.o[q.a]}” is much longer than the other answers: ${q.q}`);
    assert.ok(right >= Math.min(...others) * 0.7, `“${q.o[q.a]}” is much shorter than the other answers: ${q.q}`);
  }
  // 1 in 4 is what a guess gets
  assert.ok(longest / all.length > 0.12 && longest / all.length < 0.35, `the longest answer is right in ${longest} of ${all.length}`);
});
test('every stage has its name, video, quiz and mission', () => {
  for (const [level, letter] of [[basic, 'b'], [middle, 'i']] as const) {
    assert.equal(level.stages.length, STAGES[level.track].length);
    assert.ok(`${level.track}-intro` in VIDEOS);
    level.stages.forEach((s, i) => {
      assert.ok(`${level.track}-${i + 1}` in VIDEOS);
      assert.equal(!!s.mission, !!PARAMS[`${letter}${i + 1}`]);
      assert.ok(s.quiz.length === 5 && new Set(s.quiz.map((q) => q.q)).size === 5 && s.quiz.every((q) => q.o.length === 4 && new Set(q.o).size === 4 && q.o[q.a] && q.why));
    });
  }
});
test('video links: YouTube in every form, files, and nothing yet', () => {
  const tube = { kind: 'youtube', src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&autoplay=1' };
  for (const u of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ?si=abc', 'https://m.youtube.com/watch?app=x&v=dQw4w9WgXcQ&t=5s', 'https://youtube.com/shorts/dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ']) assert.deepEqual(source(u), tube, u);
  assert.deepEqual(source(' videos/a.mp4 '), { kind: 'file', src: 'videos/a.mp4' });
  assert.equal(source(''), null);
});
test('every mission has its tutorial video', () => {
  for (const [letter, count] of [['b', 6], ['i', 11], ['p', 8]] as const) for (let n = 1; n <= count; n++) {
    const file = VIDEOS[`mission-${letter}${n}`];
    assert.ok(file, `mission-${letter}${n}`);
    if (source(file)?.kind === 'file') assert.ok(existsSync(new URL(`../public/${file}`, import.meta.url)), file);
  }
});
