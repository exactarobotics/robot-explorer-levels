// Shared by both pages: saved progress, levels, messages, confetti, and the
// button that connects a real arm.
import { accountButton, keep, leave, load, otherTab, rename, user } from './account.ts';
import { both, changes, copy, merge, type Progress } from './progress.ts';
import type { Motor, Pose } from './arm.ts';
import { leaderUsb, usb, type RealArm, type Usb } from './robot.ts';
import { sleep, Stopped } from './usb/robot.ts';

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export const progress: Progress = load();
/** The name the student signed up with. Certificates print it, and nothing on this site changes it. */
export const fullName = () => progress.name || user?.name || 'Explorer';
/** Tells the page that progress arrived from the student's account. */
export const news = new EventTarget();
export type Saving = 'saved' | 'saving' | 'waiting';
let timer = 0, sending: Promise<unknown> = Promise.resolve();
const say = (state: Saving) => {
  document.getElementById('account')?.setAttribute('data-saving', state);
  news.dispatchEvent(new CustomEvent('saving', { detail: state }));
};
/** What was finished in another tab, or while this page rested behind the back button, counts here at once. */
function catchUp() {
  const there = load(), before = copy(progress);
  for (const k of ['badges', 'stars', 'steps'] as const) progress[k] = both(there[k], progress[k]);
  if (changes(before, progress).length) news.dispatchEvent(new Event('progress'));
}
otherTab(catchUp);
addEventListener('pageshow', (e) => { if (e.persisted) catchUp(); });
/** Keep the progress in this browser and, a moment later, in the student's account. */
export const save = () => {
  // never write over what another tab finished
  const there = load();
  for (const k of ['badges', 'stars', 'steps'] as const) progress[k] = both(there[k], progress[k]);
  keep(progress);
  if (!user) return;
  rename(progress.name);
  say('saving');
  clearTimeout(timer);
  timer = window.setTimeout(send, 2500);
};
/** Send what is waiting now. Resolves false if the account can't be reached. */
export async function send() {
  clearTimeout(timer);
  timer = 0;
  // one at a time, so an older copy never arrives last
  const job = sending.then(async () => (await import('./cloud.ts')).push(progress));
  sending = job.catch(() => undefined);
  return job.then(() => { if (!timer) say('saved'); return true; }, () => { say('waiting'); return false; });
}
/** Fetches the student's progress from their account when a page opens. */
export async function account() {
  accountButton();
  if (!user) return;
  say('saving');
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) send(); });
  addEventListener('online', send);
  try {
    const cloud = await import('./cloud.ts');
    if (!(await cloud.valid())) { leave(); location.reload(); return; }
    const before = copy(progress), job = cloud.sync(before);
    sending = job.catch(() => undefined);
    const all = await job;
    // what the student did while this was on its way stays
    Object.assign(progress, merge(before, progress, all));
    keep(progress);
    rename(progress.name);
    accountButton();
    news.dispatchEvent(new Event('progress'));
    if (changes(all, progress).length) save();
    else say('saved');
  } catch (e) {
    console.warn('account:', e);
    say('waiting');
  }
}

/** A progress bar. `bar(el, 40)` fills it. */
export const barHtml = (label: string, id = '') => `<span class="pbar"${id ? ` id="${id}"` : ''} role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="${label}"><i></i></span>`;
export function bar(el: Element, percent: number) {
  el.setAttribute('aria-valuenow', String(percent));
  el.classList.toggle('full', percent === 100);
  (el.firstElementChild as HTMLElement).style.width = `${percent}%`;
}

/** Reduced motion: no confetti, no looping demos. */
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function levels(onChange: () => void) {
  const all = document.querySelectorAll<HTMLButtonElement>('.levels button');
  const set = (l: Progress['level']) => {
    progress.level = l;
    save();
    document.body.className = `l${l}`;
    all.forEach((b) => {
      const on = Number(b.dataset.l) === l;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    onChange();
  };
  all.forEach((b) => (b.onclick = () => set(Number(b.dataset.l) as Progress['level'])));
  set(progress.level);
  news.addEventListener('progress', () => set(progress.level));
}

/** Exa, the guide: a small robot arm that looks at the student. Its gripper points at the speech bubble. */
const EXA = `<svg class="exa-arm" viewBox="2 1 73 62" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
<path d="M5 61.5v-2a5 5 0 0 1 5-5h20a5 5 0 0 1 5 5v2z" fill="#1f2638" stroke="#1f2638" stroke-width="2"/>
<path d="M20 51L11 31L28 19" fill="none" stroke="#1f2638" stroke-width="13"/><path d="M20 51L11 31L28 19" fill="none" stroke="#fff4e6" stroke-width="7.5"/>
<circle cx="20" cy="51" r="6.5" fill="#ff6a1c" stroke="#1f2638" stroke-width="2.5"/><circle cx="20" cy="51" r="2" fill="#1f2638"/>
<circle cx="11" cy="31" r="6" fill="#1fa04a" stroke="#1f2638" stroke-width="2.5"/><circle cx="11" cy="31" r="1.8" fill="#1f2638"/>
<g class="exa-claw"><path d="M50 13.5L60 6.5L69.5 13" fill="none" stroke="#1f2638" stroke-width="8"/><path d="M50 13.5L60 6.5L69.5 13" fill="none" stroke="#ff6a1c" stroke-width="3.4"/></g>
<g class="exa-claw low"><path d="M50 26.5L60 33.5L69.5 27" fill="none" stroke="#1f2638" stroke-width="8"/><path d="M50 26.5L60 33.5L69.5 27" fill="none" stroke="#ff6a1c" stroke-width="3.4"/></g>
<rect x="22" y="5" width="30" height="30" rx="10" fill="#ff6a1c" stroke="#1f2638" stroke-width="3"/><rect x="26.5" y="10.5" width="21" height="19" rx="7.5" fill="#fff4e6"/>
<g class="exa-eyes" fill="#1f2638"><circle cx="32.5" cy="18" r="2.9"/><circle cx="42" cy="18" r="2.9"/><g fill="#fff"><circle cx="33.5" cy="17" r="1"/><circle cx="43" cy="17" r="1"/></g></g>
<path d="M33.5 23.5q3.75 3.5 7.5 0" fill="none" stroke="#1f2638" stroke-width="2.2"/></svg>`;
export function faces() {
  document.querySelectorAll('.exa-face').forEach((el) => (el.innerHTML = EXA));
}

let toastTimer = 0;
export function toast(text: string, ms = 2800) {
  const t = $('toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('show'), ms);
}

interface Bit { x: number; y: number; vx: number; vy: number; r: number; c: string; a: number; life: number }
let bits: Bit[] = [];
export function confetti() {
  if (still) return;
  const cv = $<HTMLCanvasElement>('confetti'), g = cv.getContext('2d')!;
  cv.width = innerWidth;
  cv.height = innerHeight;
  const colors = ['#3b82f6', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6', '#ff6a1c'];
  const idle = !bits.length;
  for (let i = 0; i < 140; i++) bits.push({ x: innerWidth / 2, y: innerHeight * 0.55, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 16 - 6, r: Math.random() * 6 + 4, c: colors[i % 6], a: Math.random() * 6, life: 1 });
  const burst = () => {
    g.clearRect(0, 0, cv.width, cv.height);
    for (const b of bits) {
      b.vy += 0.45; b.x += b.vx; b.y += b.vy; b.a += 0.2; b.life -= 0.008;
      g.save();
      g.globalAlpha = Math.max(0, b.life);
      g.translate(b.x, b.y);
      g.rotate(b.a);
      g.fillStyle = b.c;
      g.fillRect(-b.r / 2, -b.r / 4, b.r, b.r / 2);
      g.restore();
    }
    bits = bits.filter((b) => b.life > 0 && b.y < cv.height + 40);
    if (bits.length) requestAnimationFrame(burst);
    else g.clearRect(0, 0, cv.width, cv.height);
  };
  if (idle) requestAnimationFrame(burst);
}

// ---------------------------------------------------------------------------
/** A question in a dialog. Resolves true when the person agrees. */
export function ask(title: string, html: string, yes: string, no = 'Not now') {
  return new Promise<boolean>((done) => {
    const d = document.createElement('dialog');
    d.className = 'usb-box';
    d.innerHTML = `<h3></h3>${html}<form method="dialog" class="row"><button value="no"></button><button class="yes" value="yes" autofocus></button></form>`;
    d.querySelector('h3')!.textContent = title;
    d.querySelector('button')!.textContent = no;
    d.querySelector('.yes')!.textContent = yes;
    d.onclose = () => { d.remove(); done(d.returnValue === 'yes'); };
    document.body.append(d);
    d.showModal();
  });
}

/** Asks for a whole number. Resolves null when the person closes it (or `signal` ends it). */
export function askNumber(title: string, low: number, high: number, signal: AbortSignal) {
  return new Promise<number | null>((done) => {
    const d = document.createElement('dialog');
    d.className = 'usb-box';
    d.innerHTML = `<h3></h3><form method="dialog"><div class="number"><button type="button" aria-label="One less">−</button><input type="number" inputmode="numeric" required autofocus><button type="button" aria-label="One more">+</button></div><p class="range"></p><div class="row"><button type="button" class="no">Cancel</button><button class="yes" value="yes">OK</button></div></form>`;
    d.querySelector('h3')!.textContent = title;
    d.querySelector('.range')!.textContent = `From ${low} to ${high}.`;
    const box = d.querySelector('input')!, [less, more] = d.querySelectorAll<HTMLButtonElement>('.number button');
    Object.assign(box, { min: String(low), max: String(high), step: '1', value: String(Math.min(high, Math.max(low, 3))) });
    less.onclick = () => box.stepDown();
    more.onclick = () => box.stepUp();
    d.querySelector<HTMLButtonElement>('.no')!.onclick = () => d.close();
    signal.addEventListener('abort', () => d.close(), { once: true });
    d.onclose = () => { d.remove(); done(d.returnValue === 'yes' && !signal.aborted ? Number(box.value) : null); };
    document.body.append(d);
    d.showModal();
    box.select();
  });
}

/** Helps to find the right USB port: the one that appears when the cable goes in. It stays open beside the browser's own list.
 *  `name` is what to unplug, like "follower". Resolves null when the person gives up. */
export function choosePort(name: string) {
  return new Promise<SerialPort | null>((done) => {
    const other = ([[usb, 'follower'], [leaderUsb, 'leader']] as const).find(([l, n]) => l.port && n !== name);
    const d = document.createElement('dialog');
    d.className = 'usb-box ports';
    d.innerHTML = `<h3>🔌 Find the ${name}’s USB port</h3><p>The computer can have many ports. This way you always pick the right one:</p>
<ol><li><b>Unplug</b> the ${name}’s USB cable from the computer.${other ? ` Leave the ${other[1]}’s cable in.` : ''}</li><li>Press <b>Show the ports</b>. The browser opens a small list.</li><li><b>Plug the cable in again</b> and wait a moment. The name that <b>appears now</b> is your ${name}.</li><li>Click that name, then <b>Connect</b>.</li></ol>
<p class="bad" role="alert" hidden></p>
<details><summary>Does no new name appear?</summary><ul><li>⚡ Is the robot’s power switched on?</li><li>🔌 Try another USB socket on the computer.</li><li>🧵 Try another cable. Some can only charge.</li></ul></details>
<div class="row"><button type="button" class="no">Cancel</button><button type="button" class="yes" autofocus>Show the ports</button></div>`;
    const bad = d.querySelector<HTMLElement>('.bad')!, yes = d.querySelector<HTMLButtonElement>('.yes')!, steps = d.querySelectorAll('li');
    let port: SerialPort | null = null;
    const listing = (on: boolean) => {
      d.classList.toggle('listing', on);
      yes.disabled = on;
      yes.textContent = on ? 'Now plug it in…' : 'Show the ports';
      for (const i of [0, 1]) steps[i].classList.toggle('done', on);
      for (const i of [2, 3]) steps[i].classList.toggle('now', on);
    };
    const wrong = (text: string) => { bad.textContent = text; bad.hidden = !text; };
    yes.onclick = async () => {
      wrong('');
      listing(true);
      try {
        const p = await navigator.serial!.requestPort();
        if (other && p === other[0].port) wrong(`That is the ${other[1]}’s port, and it is already connected. Unplug only the ${name}’s cable, then try again.`);
        else { port = p; d.close(); }
      } catch { wrong('No port was chosen. Unplug the cable and try again.'); }
      listing(false);
    };
    d.querySelector<HTMLButtonElement>('.no')!.onclick = () => d.close();
    d.onclose = () => { d.remove(); done(port); };
    document.body.append(d);
    d.showModal();
  });
}
/** Finds the port of an arm and connects it. */
export async function connectArm(link: Usb) {
  const port = await choosePort(link === leaderUsb ? 'leader' : 'follower');
  if (port) await link.connect(port);
}

/** Explains why an arm did not connect, and offers the way out. */
export async function notConnected(link: Usb) {
  const p = document.createElement('p');
  p.className = 'bad';
  p.textContent = link.link.error ?? '';
  const uncalibrated = /calibrat/i.test(p.textContent);
  const yes = await ask(`The ${link.who} did not connect`, p.outerHTML, uncalibrated ? '📐 Calibrate it now' : 'Choose the port again', 'Close');
  if (yes && uncalibrated) location.href = 'calibrate.html';
  else if (yes) await connectArm(link);
}

/** The "Connect my arm" button in the top bar. */
export function usbButton() {
  const b = $<HTMLButtonElement>('usb');
  const show = () => {
    const { state } = usb.link;
    b.dataset.state = state;
    b.innerHTML = `<i></i><span aria-hidden="true">🔌</span><span class="word">${{ off: 'Connect my arm', connecting: 'Connecting…', ready: 'Arm connected', error: 'Try again' }[state]}</span>`;
    b.setAttribute('aria-label', { off: 'Connect my arm', connecting: 'Connecting', ready: 'Arm connected. Disconnect', error: 'Connecting failed. Try again' }[state]);
    document.body.dataset.usb = state;
  };
  usb.addEventListener('change', () => {
    show();
    if (usb.link.state === 'ready') toast('🔌 Your arm is connected!');
    if (usb.link.state === 'error') notConnected(usb);
  });
  b.onclick = async () => {
    if (usb.link.state === 'connecting') return;
    if (usb.arm) {
      if (await ask('Disconnect the arm?', '<p>The motors stay as they are. If they are holding the arm up, support it before you switch the power off.</p>', 'Disconnect', 'Keep it connected')) await usb.disconnect();
    } else if (!usb.supported) {
      await ask('Use Chrome or Edge on a computer', '<p>Only these browsers can talk to the arm over USB. Everything else here works with the on-screen arm.</p>', 'OK', 'Close');
    } else if (await ask('🦺 Before you connect a real arm', `<ul><li>🧹 Is the space around the arm clear?</li><li>⏹️ Stop is the red button or the <b>Esc</b> key.</li><li>🧑‍🏫 Is a teacher or another adult with you?</li><li>📏 Has the arm been <a href="calibrate.html">calibrated</a> once?</li></ul><p>Connecting doesn’t move the arm. Here you connect the <b>follower</b>, the arm that works.</p>`, 'Next')) await connectArm(usb);
  };
  show();
}

/** Runs a movement on the real arm with the red Stop button showing. Resolves false if it was stopped. */
let moving: AbortController | null = null;
export const stopReal = () => moving?.abort();
export async function onRealArm(job: (arm: RealArm, signal: AbortSignal) => Promise<void>) {
  const arm = usb.arm;
  if (!arm || moving) return false;
  moving = new AbortController();
  $('halt').hidden = false;
  try {
    await job(arm, moving.signal);
    return true;
  } catch (e) {
    if (e instanceof Stopped) toast('⏹️ Stopped. The arm is holding still.');
    else toast(`⚠️ ${e instanceof Error ? e.message : e}`, 6000);
    return false;
  } finally {
    moving = null;
    $('halt').hidden = true;
  }
}

let agreed = false;
/** Asked once per visit, before the real arm moves for the first time. */
export async function readyToMove() {
  agreed ||= await ask('🦺 The real arm is about to move', '<ul><li>🧹 Is the space around it clear?</li><li>✋ Keep your hands out while it moves.</li><li>⏹️ Stop with the red button or <b>Esc</b>.</li><li>🧑‍🏫 Is a teacher or another adult with you?</li></ul>', 'Yes, start');
  return agreed;
}

// ---- sliders that move the real arm ----
let wanted: Partial<Pose> = {}, sliding: Promise<void> | null = null, ending = false;
/** After Stop, the table or a question, a slider that is still held does nothing until it is let go. */
let letGo = false;
for (const e of ['pointerdown', 'pointerup', 'pointercancel']) addEventListener(e, () => { letGo = false; }, true);
addEventListener('keydown', (e) => { if (!e.repeat && e.key !== 'Escape') letGo = false; }, true);
/** Where a slider sent this joint of the real arm, if one did. */
export const slideGoal = (m: Motor) => wanted[m];
/** A slider asks the real arm to go to `v`. `changed` is called when the arm starts and stops following. */
export async function slideTo(m: Motor, v: number, changed: () => void = () => {}) {
  if (!usb.arm || letGo || ending) return;
  if (!agreed) {
    letGo = true;
    if (await readyToMove()) toast('👍 Now move the slider. The arm follows.');
    letGo = true;
    return;
  }
  wanted[m] = v;
  if (sliding) return;
  let finish = () => {};
  sliding = new Promise((r) => (finish = r));
  const fine = await onRealArm(async (arm, signal) => {
    try {
      for (let there = performance.now(); !ending && performance.now() - there < 800;) {
        if (signal.aborted) throw new Stopped();
        if (!(await arm.nudge(wanted))) there = performance.now();
        await sleep(20, signal);
      }
    } catch (e) {
      if (e instanceof Stopped) await arm.hold().catch(() => undefined);
      throw e;
    }
  });
  if (!fine) { wanted = {}; letGo = true; }
  sliding = null;
  finish();
  changed();
}
/** Ends following the sliders, before something else moves the arm. */
export async function endSlide() {
  ending = true;
  await sliding;
  ending = false;
  wanted = {};
}
usb.addEventListener('change', () => { endSlide(); });
export function stopButton(alsoStop: () => void = () => {}) {
  const b = document.createElement('button');
  b.id = 'halt';
  b.hidden = true;
  b.textContent = '■ STOP';
  const stop = () => { stopReal(); alsoStop(); };
  b.onclick = stop;
  addEventListener('keydown', (e) => { if (e.key === 'Escape') stop(); });
  document.body.append(b);
}

/** The real arm's motors go loose, after the person says they are holding it. */
export async function relaxReal(arm: RealArm, no = 'Cancel') {
  await endSlide();
  if (!(await ask('✋ Hold the arm first', '<p>The motors are about to let go, and a raised arm will drop. Hold it with one hand, then continue.</p>', 'I’m holding it', no))) return false;
  await arm.relax();
  return true;
}
