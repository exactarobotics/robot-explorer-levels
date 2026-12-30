// ⭐ YOUR VIDEOS GO HERE.
//
// Put the link between the quotes and push. Until then the page shows a
// "video is coming" box in that place. Two kinds of link work:
//   YouTube:       'https://www.youtube.com/watch?v=XXXXXXXXXXX'  (or https://youtu.be/…)
//   your own file: 'videos/meet-the-robot.mp4'  → put the file in the folder public/videos/
//                  (GitHub takes files up to 100 MB; for longer videos use YouTube)
export const VIDEOS: Record<string, string> = {
  // Basic
  'basic-intro': 'videos/what-is-a-robot.mp4', //  What is a robot?
  'basic-1': 'videos/meet-the-robot.mp4', //      Meet the Robot: what each motor turns
  'basic-2': 'videos/reach-any-point.mp4', //      Reach Any Point
  'basic-3': 'videos/teach-a-robot.mp4', //      Teach a Robot
  'basic-4': 'videos/path-of-a-robot.mp4', //      Path of a Robot
  'basic-5': 'videos/robotic-operation.mp4', //      Let's Do a Robotic Operation (pick and place)
  'basic-6': 'videos/teleoperation.mp4', //      Teleoperation

  // Intermediate
  'middle-intro': 'videos/what-is-a-robot-really.mp4', // What is a robot? (with more detail)
  'middle-1': 'videos/unlock-the-robots-freedom.mp4', //     Degrees of freedom
  'middle-2': 'videos/angles-in-place-out.mp4', //     Forward kinematics
  'middle-3': 'videos/think-backwards.mp4', //     Inverse kinematics
  'middle-4': 'videos/grab-it-by-numbers.mp4', //     Pick and place, calculated
  'middle-5': 'videos/need-for-speed.mp4', //     Velocity and acceleration
  'middle-6': 'videos/smooth-operator.mp4', //     Smooth motion
  'middle-7': 'videos/the-robot-that-checks-itself.mp4', //     Open loop and closed loop
  'middle-8': 'videos/how-robots-talk.mp4', //     ROS 2
  'middle-9': 'videos/through-the-robots-eyes.mp4', //     Teleoperation with cameras
  'middle-10': 'videos/seek-the-cube.mp4', //    Computer vision
  'middle-11': 'videos/show-it-ten-times.mp4', //    Imitation learning
  'middle-12': 'videos/the-road-ahead.mp4', //    Gazebo, RViz and other advanced topics
};

import { join, type Range, unseen } from './path.ts';

/** What to show for a link: a YouTube video, a file, or nothing yet. */
export function source(link: string): { kind: 'youtube' | 'file'; src: string } | null {
  const url = link.trim();
  if (!url) return null;
  const id = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/.exec(url)?.[1];
  return id ? { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${id}?rel=0&autoplay=1` } : { kind: 'file', src: url };
}
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2], SPEED = 'robot-explorer-levels.speed';
const speedBar = `<div class="speeds" role="group" aria-label="Video speed"><span>⏩ Speed</span>${SPEEDS.map((s) => `<button type="button" data-speed="${s}" aria-pressed="${s === 1}">${s}×</button>`).join('')}</div>`;
/** The speed buttons under each video. The choice stays for the next videos on this computer. */
export function speedButtons() {
  let speed = 1;
  try { speed = SPEEDS.find((s) => String(s) === localStorage.getItem(SPEED)) ?? 1; } catch { /* normal speed */ }
  document.querySelectorAll<HTMLElement>('.video.file').forEach((box) => {
    const v = box.querySelector('video')!, all = box.querySelectorAll<HTMLButtonElement>('[data-speed]');
    const show = () => all.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === v.playbackRate)));
    v.addEventListener('ratechange', show); // also when it is changed in the browser's own menu
    all.forEach((b) => (b.onclick = () => {
      v.defaultPlaybackRate = v.playbackRate = Number(b.dataset.speed);
      try { localStorage.setItem(SPEED, b.dataset.speed!); } catch { /* only this video */ }
    }));
    v.defaultPlaybackRate = v.playbackRate = speed;
    show();
  });
}
/** The box for one video. YouTube is only loaded when the student presses play. */
export function videoBox(key: string, title: string, about: string) {
  const v = source(VIDEOS[key] ?? '');
  const words = `<div><b>${title}</b><p>${about}</p></div>`;
  if (!v) return `<div class="video soon" data-video="${key}"><span class="play" aria-hidden="true">🎬</span>${words}<span class="tagsoon">Video coming soon</span></div>`;
  if (v.kind === 'file') return `<figure class="video file" data-video="${key}"><video controls preload="metadata" playsinline src="${v.src}"></video>${speedBar}<figcaption>${words}</figcaption></figure>`;
  return `<button class="video" data-video="${key}" data-src="${v.src}" aria-label="Play the video: ${title}"><span class="play" aria-hidden="true">▶</span>${words}</button>`;
}
/** Where a student is in a video: seconds never played yet, and, at the end, a way to the part that was skipped. */
export interface Left { seconds: number; missed?: () => void }
/** Remembers which parts of a video were played. */
export interface Memory { get: (video: string) => Range[]; keep: (video: string, parts: Range[]) => void }
/** Calls `seen` when all of a video was played, `broken` when it can't be, and `left` with what is still to watch. */
export function watchVideo(box: HTMLElement, memory: Memory, seen: () => void, broken: () => void, left: (l: Left) => void = () => {}) {
  const v = box.querySelector('video');
  if (!v) { // YouTube doesn't tell how much was played; a missing video can't be watched
    if (box.matches('button')) box.addEventListener('click', seen);
    else broken();
    return;
  }
  const name = box.dataset.video!, before = memory.get(name);
  let saved = 0, over = false;
  const look = () => {
    if (over || !(v.duration > 0) || !Number.isFinite(v.duration)) return;
    const parts = join([...before, ...Array.from({ length: v.played.length }, (_, i): Range => [v.played.start(i), v.played.end(i)])]), rest = unseen(parts, v.duration);
    if (v.played.length && (v.paused || Math.abs(v.currentTime - saved) > 2 || !rest.length)) { saved = v.currentTime; memory.keep(name, parts); }
    if (!rest.length) { over = true; return seen(); }
    left({ seconds: Math.ceil(rest.reduce((s, [a, b]) => s + b - a, 0)), missed: v.ended ? () => { v.currentTime = rest[0][0]; v.play().catch(() => undefined); } : undefined });
  };
  // go on where the student stopped last time
  const start = () => { const rest = unseen(before, v.duration); if (before.length && rest.length && v.currentTime === 0) v.currentTime = Math.max(0, rest[0][0] - 1); look(); };
  if (v.readyState) start(); else v.addEventListener('loadedmetadata', start, { once: true });
  for (const e of ['timeupdate', 'pause', 'playing', 'ended']) v.addEventListener(e, look);
  v.addEventListener('ended', () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined); });
  v.addEventListener('error', broken);
  if (v.error) broken();
  // blocked or very slow networks: no picture after a while
  setTimeout(() => { if (!v.readyState) broken(); }, 15000);
}
export function playVideos() {
  document.querySelectorAll<HTMLElement>('button.video').forEach((b) => (b.onclick = () => {
    const box = document.createElement('div');
    box.className = 'video on';
    box.innerHTML = `<iframe title="Video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    box.querySelector('iframe')!.src = b.dataset.src!;
    b.replaceWith(box);
  }));
}
