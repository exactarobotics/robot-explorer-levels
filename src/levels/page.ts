// Builds a guide page (Basic or Intermediate) from its lessons. The address
// without anything is the map; ?stage=3 is one stage, one step at a time:
// video, theory with its simulation, quiz, mission (the order is in path.ts). Structure adapted from WebRobot's
// student guide (MIT, Copyright (c) 2026 ailab-kr contributors).
import { signedOut, studyNeedsAccount } from '../account.ts';
import type { Pose } from '../arm.ts';
import { $, account, askOpenAll, confetti, faces, news, openAll, progress, save, setOpenAll, still, stopButton, toast, usbButton } from '../common.ts';
import { BASIC, MIDDLE } from '../missions/index.ts';
import { done, finished, home, missionOpen, needed, nextStage, nextStep, stageDone, stageLink, stageOpen, stepKey, stepOpen, stepsOf, type Step, WATCH } from '../path.ts';
import { keyOf, mine } from '../progress.ts';
import { flips, scoredQuizzes, type Question } from '../quizzes.ts';
import { usb } from '../robot.ts';
import { arm3d } from '../scene/scene.ts';
import { playVideos, videoBox, watchVideo } from '../videos.ts';
import { STAGES } from './names.ts';

export interface Stage { emoji: string; color: string; kick: string; time: string; tag: string; lead: string; video: string; theory: string; remember: string; labTitle: string; lab: string; quiz: Question[]; mission?: string; tips: string[] }
export interface Level {
  track: 'basic' | 'middle'; name: string; cert: string; topics: string;
  hero: { title: string; text: string; exa: string };
  intro: { title: string; video: string; lead: string; theory: string; remember: string; labTitle: string; lab: string };
  stages: Stage[];
}

const talk = (theory: string, remember: string) => `<div class="card"><h3 class="part">📖 Theory</h3><div class="talk"><div class="face exa-face"></div><div class="bubble theory">${theory}</div></div><div class="remember">${remember}</div></div>`;
const lab = (title: string, html: string) => `<div class="card lab"><h3>🧪 ${title}</h3>${html}</div>`;

export function build(level: Level, words: [string, string, string][]) {
  const { track, stages, hero, intro } = level, names = STAGES[track], all = track === 'basic' ? BASIC : MIDDLE, N = stages.length;
  const key = (n: number) => keyOf(track, n), missions = `missions.html?m=${key(1)}`;
  // ---- which page this is ----
  const query = new URLSearchParams(location.search), asked = query.get('stage'), hash = location.hash.slice(1);
  // links from before every stage had its own page
  const old = hash === 'robot' ? 0 : Number(/^s(\d+)$/.exec(hash)?.[1] ?? NaN);
  const here = asked !== null && /^\d+$/.test(asked) && Number(asked) <= N ? Number(asked) : asked === null && old >= 0 && old <= N ? old : null;
  if (here !== null) studyNeedsAccount();
  const pages = [0, ...stages.map((_, i) => i + 1)];
  const title = (n: number) => (n ? names[n - 1][1] : intro.title), called = (n: number) => (n ? `Stage ${n}` : 'Start here');

  const STEP: Record<Step, [string, string]> = { video: ['🎬', 'Video'], theory: ['📖', 'Theory'], quiz: ['❓', 'Quiz'], mission: ['🚀', 'Mission'] };
  /** The way on, under every step. */
  const onward = (step: Step) => `<div class="onward" data-after="${step}"><span class="todo" role="status"></span><a class="go sun" hidden></a><button class="go sun" hidden></button></div>`;
  const panel = (step: Step, html: string) => `<div class="panel" data-step="${step}" tabindex="-1" hidden>${html}${onward(step)}</div>`;
  // every stage stays on the page, because the simulations look for their boxes when it loads; only one is shown
  const stage = (n: number) => {
    const s = n ? stages[n - 1] : null, m = s?.mission ? all[n - 1] : null, part = s ?? intro, steps = stepsOf(track, n), on = n === here;
    return `<section class="stage lesson" id="${n ? `s${n}` : 'robot'}" style="--c:${s?.color ?? '#f43f5e'}"${on ? '' : ' hidden'}>
  <div class="crumbs"><a href="${home(track)}">← All stages</a><span>${level.name}</span></div>
  <div class="stage-head"><div class="big">${s?.emoji ?? '🤖'}</div><div><div class="no">${s ? `<b>STAGE ${n}</b> OF ${N} · ${s.kick}` : 'START HERE'}</div><h1>${title(n)}</h1></div><div class="meta">⏱ ${s ? `${s.time}<br>${s.tag}` : '5 min<br>🎬 Video'}</div></div>
  <ol class="path" aria-label="Steps of this stage">${steps.map((k, i) => `<li><button data-go="${k}"><span class="mark" data-n="${i + 1}" aria-hidden="true"></span><span class="e" aria-hidden="true">${STEP[k][0]}</span><b>${STEP[k][1]}</b><span class="sr"></span></button></li>`).join('')}</ol>
  ${panel('video', `<p class="lead">${part.lead}</p>${on ? videoBox(`${track}-${n || 'intro'}`, title(n), part.video) : ''}`)}
  ${panel('theory', `<div class="cols">${talk(part.theory, part.remember)}${lab(part.labTitle, part.lab)}</div>`)}
  ${s ? panel('quiz', `<div class="card quiz" data-stage="${n}"><h3>❓ Quiz</h3><p class="rule-line">${s.quiz.length} questions. Your <b>first</b> answer counts. <b>${needed(s.quiz.length)} right</b> ${m ? 'opens the mission' : 'finishes the stage'}. Try as often as you like.</p></div>`) : ''}
  ${s && m ? panel('mission', `<div class="card mission big"><div class="em" aria-hidden="true">${m.emoji}</div><div><div class="no">MISSION ${n}</div><h2>${m.title}</h2><p>${s.mission}</p><p class="small">🔌 First you connect your robot, or choose the on-screen arm. Then the mission starts.</p></div></div>`) : ''}
  ${s ? `<details class="teacher"><summary>👩‍🏫 Teacher tips</summary><ul>${s.tips.map((t) => `<li>${t}</li>`).join('')}</ul></details>` : ''}
</section>`;
  };
  $('app').innerHTML = `
<nav class="robots" aria-label="Choose your robot"><span class="ask-robot">Choose your robot</span><div><a href="planar.html">📐 Planar robot</a><a href="./" class="on" aria-current="true">🦾 SO-101 arm</a></div></nav>
<div class="top"><div class="wrap">
  <a class="brand" href="./"><svg width="30" height="30" viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="14" width="44" height="38" rx="14" fill="#ff6a1c"/><circle cx="25" cy="32" r="6" fill="#fff"/><circle cx="39" cy="32" r="6" fill="#fff"/><circle cx="32" cy="8" r="5" fill="#1fa04a"/></svg>Robot Explorer <small>· Exacta</small></a>
  <span class="sp"></span>
  <nav class="levels" aria-label="Level"><a href="./"${track === 'basic' ? ' class="on" aria-current="true"' : ''}>🌱 Basic</a><a href="intermediate.html"${track === 'middle' ? ' class="on" aria-current="true"' : ''}>🌿 Inter<span class="long">mediate</span></a><a href="advanced.html">🌳 Adv<span class="long">anced</span></a></nav>
  <span class="badges" title="Badges you have earned">🏅 <span id="badgeCount">0</span>/${N}</span>
  <button class="usb" id="usb"></button>
  <a class="account" id="account" href="account.html" hidden></a>
  <a class="go" id="toMissions" href="${missions}" aria-label="Go to the missions">🤖 <span class="lbl">Missions →</span></a>
</div></div>
<header class="hero"${here === null ? '' : ' hidden'}>
  <div class="wrap">
    <div>
      <p class="chip">${level.name} level</p>
      <h1>${hero.title}</h1>
      <p>${hero.text}</p>
      <div class="buttons"><a class="go sun" id="goOn" href="${stageLink(track, 0)}">Start exploring ✨</a><a class="go ghost" href="#safety">Read the safety rules first</a></div>
      ${signedOut ? '<p class="small signin-note">👤 <b>Sign in to start.</b> <a href="account.html#signup">Make a free account</a> or <a href="account.html#signin">sign in</a>. It keeps your progress on every computer.</p>' : ''}
      <p class="small">🔌 Got an SO-101 on your desk? Choose <b>Connect my arm</b>. New arm? <a href="calibrate.html"><b>Calibrate it</b></a> first. No arm? Everything also works on screen.</p>
    </div>
    <div class="exa-stage"><div class="bubble">${hero.exa}</div><div class="arm-box" id="hero-arm"><img src="arm.webp" alt="The SO-101 follower arm: cream body, grey forearm and orange gripper" width="954" height="882"></div></div>
  </div>
  <div class="wrap one"><nav class="map" aria-label="Explorer map"><h2>🗺️ Explorer map</h2><p>In every stage: 🎬 video → 📖 theory → ❓ quiz → 🚀 mission. Finish a stage to open the next one.</p>
    <div class="nodes n${N}">${pages.map((n) => `<a class="node" href="${stageLink(track, n)}" data-s="${n}" style="--c:${n ? stages[n - 1].color : '#f43f5e'}"><span class="dot">${n ? stages[n - 1].emoji : '🤖'}</span><span class="no">${n ? `STAGE ${n}` : 'START'}</span><span class="lbl">${title(n)}</span><span class="state"></span></a>`).join('')}<a class="node" href="#cert" style="--c:#1f2638"><span class="dot">🏆</span><span class="no">FINAL</span><span class="lbl">Certificate</span></a></div>
    <p class="teach-open"><span id="openText"></span> <button class="pill" id="openAll"></button></p>
  </nav></div>
</header>
<main class="wrap">
<section class="stage lesson" id="closed" hidden><div class="card closed"><div class="em" aria-hidden="true">🔒</div><h1></h1><p></p><div class="buttons"><a class="go sun"></a><a class="go ghost" href="${home(track)}">🗺️ All stages</a></div><button class="linky" id="openHere">👩‍🏫 I’m a teacher: open all stages</button></div></section>
${pages.map(stage).join('\n')}
<div id="home"${here === null ? '' : ' hidden'}>
<section class="stage" id="cert" style="--c:#1f2638">
  <div class="stage-head"><div class="big" style="background:#fde68a">🏆</div><div><div class="no">FINAL</div><h2>Your certificate</h2></div></div>
  <div class="cert-wrap">
    <div class="card">
      <div class="talk"><div class="face exa-face"></div><div class="bubble"><p style="margin:0">${track === 'basic' ? 'All six badges? Great work, explorer! 🎉 The <a href="intermediate.html"><b>Intermediate level</b></a> shows you the maths behind all this.' : 'All twelve badges? You now know more about robots than most adults! 🎉 The <a href="advanced.html"><b>Advanced level</b></a> is coming soon.'}</p></div></div>
      <p style="margin:18px 0 8px;font-weight:700"><label for="c-name">Name on the certificate</label></p>
      <input class="name-in" id="c-name" placeholder="Your name" maxlength="28" autocomplete="off">
      <div class="buttons" style="margin-top:14px"><button class="go sun" id="c-print">🖨️ Print certificate</button></div>
      <p class="small">Your name and badges are kept in your account. <span id="c-hint"></span></p>
    </div>
    <div class="cert" id="certCard"><div class="t">CERTIFICATE</div><h3>🤖 Robot Explorer</h3><div class="name" id="c-show">Explorer</div><p id="c-text"></p><div class="stamps" id="c-stamps"></div><p>${level.topics}</p><p style="margin-top:14px;font-weight:800;color:var(--ink)" id="c-date"></p><p style="font-size:13px">Exa, your robot guide 🤖 · Exacta Robotics</p></div>
  </div>
</section>
<section class="stage" id="safety" style="--c:#f43f5e">
  <div class="stage-head"><div class="big">🦺</div><div><div class="no">ALWAYS</div><h2>Five rules for the real robot</h2></div></div>
  <p style="color:var(--dim);margin:0">On screen you can try anything. When a <b>real arm</b> moves, keep to these rules.</p>
  <div class="safety">${[['🧹', 'Clear the space', 'No people or objects where the arm can reach'], ['✋', 'Hands out', 'Never put fingers near the arm while it moves'], ['⏹️', 'Know how to stop', 'The red Stop button or the Esc key. In an emergency, unplug the power'], ['🐢', 'Slow first', 'Test with small angles and low speed'], ['🧑‍🏫', 'Not alone', 'Use the real arm with a teacher or another adult']].map(([e, b, t]) => `<div class="rule"><div class="e">${e}</div><b>${b}</b><span>${t}</span></div>`).join('')}</div>
  <div class="mission" style="margin-top:18px"><div class="m"><span class="n">📐</span><div><b>Calibrate your arm</b>Do this once for each real arm, before you connect it for the first time.</div><a href="calibrate.html">Open →</a></div></div>
</section>
<section class="stage" id="words" style="--c:#0e8ba5"><div class="stage-head"><div class="big">📚</div><div><div class="no">TAP A CARD TO TURN IT OVER</div><h2>Robot word cards</h2></div></div><div class="flips" id="words-cards"></div></section>
</div>
</main>
<footer>Robot Explorer · Exacta Robotics · <a href="${missions}">Missions</a> · <a href="calibrate.html">Calibrate your arm</a><br>Adapted from <a href="https://github.com/ailab-kr/webrobot">WebRobot</a> by ailab-kr (MIT). Robot arm model: <a href="https://github.com/TheRobotStudio/SO-ARM100">SO-ARM100</a> by TheRobotStudio (Apache-2.0). <a href="licenses.txt">Licences</a></footer>`;

  faces();
  playVideos();
  usbButton();
  stopButton();
  account();
  flips(words, 'words-cards');

  // ---- badges and certificate ----
  const go = (n: number | null) => (n === null ? `${home(track)}#cert` : stageLink(track, n));
  /** The map on the first page. */
  const map = () => {
    const open = openAll(), next = nextStage(progress, track), some = stageDone(progress, track, 0) || !!progress.steps[stepKey(track, 0, 'video')];
    document.querySelectorAll<HTMLElement>('.node[data-s]').forEach((a) => {
      const n = Number(a.dataset.s), ready = stageDone(progress, track, n), can = stageOpen(progress, track, n, open);
      a.classList.toggle('done', ready);
      a.classList.toggle('locked', !can);
      a.classList.toggle('now', n === next);
      a.querySelector('.state')!.textContent = ready ? 'Done' : !can ? '🔒 Locked' : n === next ? '▶ Go on here' : 'Open';
    });
    const a = $<HTMLAnchorElement>('goOn');
    a.href = go(next);
    a.textContent = next === null ? '🏆 Your certificate' : some ? `Continue: ${called(next)} →` : 'Start exploring ✨';
    $('openText').textContent = open ? '👩‍🏫 All stages are open on this computer.' : '👩‍🏫 Teacher?';
    $('openAll').textContent = open ? '🔒 Lock them again' : 'Open all stages';
    // the missions button: the newest mission that is open
    const best = all.filter((m) => missionOpen(progress, track, m.n)), m = best.find((x) => !progress.stars[x.key]) ?? best.at(-1);
    $<HTMLAnchorElement>('toMissions').href = `missions.html?m=${m?.key ?? key(1)}`;
  };

  // ---- one stage, one step at a time ----
  let step: Step | null = null, broken = false, left = WATCH;
  const box = here === null ? null : document.getElementById(here ? `s${here}` : 'robot')!;
  const can = (s: Step) => stepOpen(progress, track, here!, s, openAll());
  const lesson = () => {
    if (!box) return;
    const n = here!, open = stageOpen(progress, track, n, openAll()), closed = $('closed');
    box.hidden = !open;
    closed.hidden = open;
    if (!open) {
      const next = nextStage(progress, track)!;
      closed.querySelector('h1')!.textContent = `Stage ${n} is still locked`;
      closed.querySelector('p')!.innerHTML = `Finish <b>${called(next)}: ${title(next)}</b> first. Then the way to “${title(n)}” opens step by step.`;
      const a = closed.querySelector('a')!;
      a.href = go(next);
      a.textContent = `Go to ${next ? `stage ${next}` : 'the start'} →`;
      return;
    }
    step ??= nextStep(progress, track, n) ?? 'video';
    if (!can(step)) step = nextStep(progress, track, n) ?? 'video';
    const steps = stepsOf(track, n);
    box.querySelectorAll<HTMLButtonElement>('.path [data-go]').forEach((b) => {
      const s = b.dataset.go as Step, ready = done(progress, track, n, s), ok = can(s);
      b.classList.toggle('on', s === step);
      b.classList.toggle('done', ready);
      b.classList.toggle('locked', !ok);
      b.setAttribute('aria-disabled', String(!ok));
      if (s === step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.querySelector('.sr')!.textContent = ready ? ', done' : ok ? '' : ', locked';
    });
    box.querySelectorAll<HTMLElement>('.panel').forEach((p) => {
      p.hidden = p.dataset.step !== step;
      const s = p.dataset.step as Step, ready = done(progress, track, n, s), after = steps[steps.indexOf(s) + 1] as Step | undefined;
      const foot = p.querySelector<HTMLElement>('.onward')!, todo = foot.querySelector('.todo')!, a = foot.querySelector('a')!, b = foot.querySelector('button')!;
      a.hidden = b.hidden = true;
      todo.textContent = '';
      if (s === 'mission') {
        a.hidden = false;
        a.href = `missions.html?m=${key(n)}`;
        a.textContent = ready ? '🚀 Do the mission again' : '🚀 Go to the mission →';
        a.classList.toggle('ghost', ready);
      }
      if (after) {
        // the theory is read when the student says so; video and quiz are checked
        const ok = can(after) || s === 'theory' || (s === 'video' && broken);
        b.hidden = false;
        b.disabled = !ok;
        b.textContent = `Next: ${STEP[after][0]} ${STEP[after][1]} →`;
        todo.innerHTML = s === 'video' ? (ready ? '✅ The theory is open' : broken ? 'The video can’t be played here. You can go on without it.' : `Watch ${WATCH} seconds of the video to open the theory.${left < WATCH ? ` <b aria-hidden="true">${left} s to go</b>` : ''}`)
          : s === 'theory' ? (ready ? '✅ Theory done' : 'Read the theory and try the simulation. Ready for the quiz?')
          : ready ? '✅ Quiz passed' : `Answer all questions. ${needed(stages[n - 1].quiz.length)} right opens the mission.`;
        if (s === 'theory' && !n) todo.textContent = '';
        b.onclick = () => {
          if (s === 'video' && broken) mark('video');
          if (s === 'theory' && done(progress, track, n, 'video')) mark('theory');
          turn(after);
        };
      } else if (stageDone(progress, track, n) || openAll() || (s === 'theory' && !n)) {
        // the last step: on to the next stage
        const c = b;
        c.hidden = false;
        c.disabled = false;
        c.textContent = n === N ? '🏆 Your certificate →' : `Next: stage ${n + 1} →`;
        todo.textContent = n && stageDone(progress, track, n) ? `🎉 Stage ${n} is finished!` : '';
        c.onclick = () => {
          if (!n && done(progress, track, 0, 'video')) mark('theory');
          location.href = go(n === N ? null : n + 1);
        };
      } else if (s === 'mission') todo.textContent = `Finish the mission to open ${n === N ? 'your certificate' : `stage ${n + 1}`}.`;
      else todo.textContent = `Answer all questions. ${needed(stages[n - 1].quiz.length)} right finishes the stage.`;
    });
  };
  const mark = (s: 'video' | 'theory') => {
    if (progress.steps[stepKey(track, here!, s)]) return;
    progress.steps[stepKey(track, here!, s)] = Date.now();
    save();
    show();
  };
  /** Turns to another step. The back button turns back. */
  const turn = (s: Step, remember = true) => {
    if (!can(s)) {
      const first = nextStep(progress, track, here!) ?? 'video';
      return toast(`🔒 ${{ video: `Watch ${WATCH} seconds of the video`, theory: 'Finish the theory', quiz: 'Pass the quiz', mission: 'Do the mission' }[first]} first.`);
    }
    if (s === step) return;
    box!.querySelector('video')?.pause();
    step = s;
    if (remember) history.pushState(null, '', stageLink(track, here!, s));
    lesson();
    scrollTo({ top: 0, behavior: 'instant' });
    box!.querySelector<HTMLElement>(`.panel[data-step="${s}"]`)!.focus({ preventScroll: true });
  };
  if (box) {
    document.title = `${called(here!)}: ${title(here!)} · Robot Explorer`;
    const want = query.get('step') as Step;
    if (stepsOf(track, here!).includes(want)) step = want;
    box.querySelectorAll<HTMLElement>('.path [data-go]').forEach((b) => (b.onclick = () => turn(b.dataset.go as Step)));
    watchVideo(box.querySelector<HTMLElement>('[data-video]')!, () => {
      if (done(progress, track, here!, 'video')) return;
      mark('video');
      toast('✅ The theory is open! You can watch the video to the end first.', 5000);
    }, () => { broken = true; lesson(); }, (s) => { if (s !== left) { left = s; if (s) lesson(); } });
    addEventListener('popstate', () => { const s = new URLSearchParams(location.search).get('step') as Step; turn(stepsOf(track, here!).includes(s) ? s : 'video', false); });
  }
  const unlock = async () => { if (openAll()) setOpenAll(false); else if (await askOpenAll()) setOpenAll(true); show(); };
  $('openAll').onclick = $('openHere').onclick = unlock;
  // back from a mission: what was done there counts here too
  addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

  const show = () => {
    const n = mine(progress.badges, track);
    const ready = finished(progress, track) !== null;
    $('badgeCount').textContent = String(n);
    $('c-date').textContent = new Date(finished(progress, track) ?? Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    $<HTMLButtonElement>('c-print').disabled = !ready;
    $('c-print').textContent = ready ? '🖨️ Print certificate' : '🔒 Print certificate';
    $('c-hint').textContent = ready ? 'Your certificate is ready: one A4 page, landscape.' : `Finish all ${N} stages, with their missions, to print your certificate.`;
    map();
    lesson();
    $('c-stamps').textContent = stages.map((_, i) => (progress.badges[key(i + 1)] ? '🏅' : '⚪')).join('');
    $('c-text').textContent = ready ? `completed all ${N} stages of the ${level.cert}.` : `has earned ${n} of ${N} badges in the ${level.cert}.`;
    $('certCard').style.boxShadow = ready ? '8px 8px 0 #f59e0b, 0 0 0 6px #fde68a' : '';
  };
  const name = $<HTMLInputElement>('c-name');
  const showName = () => { $('c-show').textContent = progress.name || 'Explorer'; };
  name.value = progress.name;
  name.oninput = () => { progress.name = name.value.trim(); showName(); save(); };
  news.addEventListener('progress', () => { if (document.activeElement !== name) name.value = progress.name; showName(); show(); });
  $('c-print').onclick = () => { location.href = `certificate.html?level=${track}&print`; };
  show();
  showName();
  if (box && step) history.replaceState(null, '', stageLink(track, here!, step));
  scoredQuizzes(stages.map((s) => s.quiz), (n) => {
    if (progress.badges[key(n)]) return;
    progress.badges[key(n)] = Date.now();
    save();
    show();
    confetti();
    toast(finished(progress, track) !== null ? '🏆 All stages finished! Your certificate is ready to print.' : `🏅 Stage ${n} badge earned. ${all.some((m) => m.key === key(n)) ? 'The mission is open!' : ''}`, 4000);
  });

  // ---- the hero: our follower waves ----
  const scene = arm3d($('hero-arm'), { close: 0.8 });
  const wave = (t: number): Pose => ({ shoulder_pan: 14 * Math.sin(t * 0.9) - 8, shoulder_lift: -22 + 4 * Math.sin(t * 1.1), elbow_flex: -28 + 6 * Math.sin(t * 1.3), wrist_flex: -10 + 20 * Math.sin(t * 2.6), wrist_roll: 25 * Math.sin(t * 1.3), gripper: 35 + 30 * Math.sin(t * 2.6) });
  scene.send({ type: 'pose', role: 'follower', q: wave(0) });
  if (!still) {
    let on = false;
    new IntersectionObserver(([e]) => (on = e.isIntersecting)).observe($('hero-arm'));
    setInterval(() => { if (on && !document.hidden && !usb.arm) scene.send({ type: 'pose', role: 'follower', q: wave(performance.now() / 1000) }); }, 33);
  }
  // the page was empty when the browser looked for #cert
  if (here === null && hash) document.getElementById(hash)?.scrollIntoView({ behavior: 'instant' });
}
