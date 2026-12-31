// The tutorial window beside a mission: a short video that explains the task and does it once.
// Students hide it while they work. Each mission remembers whether it is open.
import { $, toast } from './common.ts';
import { keepSpeed, playVideos, videoBox } from './videos.ts';

const KEEP = 'robot-explorer-levels.tutorials';
type Choices = Record<string, boolean>;
const choices = (): Choices => { try { return JSON.parse(localStorage.getItem(KEEP) ?? '{}') ?? {}; } catch { return {}; } };

/** Shows the tutorial of a mission. It starts open, or closed when the mission is `done` already. */
export function tutorial(key: string, title: string, done: boolean) {
  const box = $('tutorial');
  if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => undefined);
  box.innerHTML = `<div class="head"><h3>🎬 Tutorial<small>See how this mission is done</small></h3><button class="btn soft" id="tutorialSmall" title="Watch it in a small window that you can move anywhere">🗗 Small window</button><button class="btn sun" id="tutorialHide" aria-controls="tutorialBody"></button></div><div id="tutorialBody">${videoBox(`mission-${key}`, title, 'Watch the mission first, then do it yourself.')}</div>`;
  playVideos();
  keepSpeed();
  const video = box.querySelector('video'), hide = $('tutorialHide'), small = $('tutorialSmall');
  const show = (open: boolean) => {
    box.classList.toggle('closed', !open);
    $('tutorialBody').hidden = !open;
    hide.textContent = open ? '✕ Hide' : '▶ Show';
    hide.setAttribute('aria-expanded', String(open));
    hide.setAttribute('aria-label', open ? 'Hide the tutorial' : 'Show the tutorial');
    small.hidden = !open || !video || !document.pictureInPictureEnabled;
  };
  show(choices()[key] ?? !done);
  hide.onclick = () => {
    const open = box.classList.contains('closed');
    if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => undefined);
    if (!open) video?.pause();
    try { localStorage.setItem(KEEP, JSON.stringify({ ...choices(), [key]: open })); } catch { /* only for now */ }
    show(open);
  };
  if (!video) return;
  // the small window stays on top while the student works, so the big one can make room
  small.onclick = async () => {
    try { await video.requestPictureInPicture(); video.play().catch(() => undefined); } catch { toast('The small window doesn’t open here. Use ✕ Hide to make room.'); }
  };
  video.addEventListener('enterpictureinpicture', () => show(false));
  video.addEventListener('leavepictureinpicture', () => { if (box.contains(video)) show(true); });
}
