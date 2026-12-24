import assert from 'node:assert/strict';
import { test } from 'node:test';
import { basic } from '../src/levels/basic.ts';
import { middle } from '../src/levels/middle.ts';
import { STAGES } from '../src/levels/names.ts';
import { PARAMS } from '../src/missions/params.ts';
import { source, VIDEOS } from '../src/videos.ts';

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
