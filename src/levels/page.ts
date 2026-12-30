// Builds a guide page (Basic or Intermediate) from its lessons. The address
// without anything is the map; ?stage=3 is one stage, one step at a time:
// watch, learn with a simulation, quick check, do it (see path.ts). Everything is open. Structure adapted from WebRobot's
// student guide (MIT, Copyright (c) 2026 ailab-kr contributors).
import { keepWatched, signedOut, studyNeedsAccount, watched } from '../account.ts';
import type { Pose } from '../arm.ts';
import { $, account, bar, barHtml, confetti, faces, news, progress, save, still, stopButton, toast, usbButton } from '../common.ts';
import { BASIC, MIDDLE } from '../missions/index.ts';
import { badges, done, finished, home, levelPart, needed, nextStage, nextStep, PASS, stageDone, stageLink, stagePart, STEP, stepKey, stepPart, stepsOf, type Step } from '../path.ts';
import { keyOf } from '../progress.ts';
import { flips, scoredQuizzes, type Question } from '../quizzes.ts';
import { usb } from '../robot.ts';
import { arm3d } from '../scene/scene.ts';
import { type Left, playVideos, videoBox, watchVideo } from '../videos.ts';
import { STAGES } from './names.ts';

export interface Stage { emoji: string; color: string; kick: string; time: string; tag: string; lead: string; video: string; theory: string; remember: string; labTitle: string; lab: string; quiz: Question[]; mission?: string; tips: string[] }
export interface Level {
  track: 'basic' | 'middle'; name: string; cert: string; topics: string;
  hero: { title: string; text: string; exa: string };
  intro: { title: string; video: string; lead: string; theory: string; remember: string; labTitle: string; lab: string };
  stages: Stage[];
}

const talk = (theory: string, remember: string) => `<div class="card"><h3 class="part">📖 Learn</h3><div class="talk"><div class="face exa-face"></div><div class="bubble theory">${theory}</div></div><div class="remember">${remember}</div></div>`;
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

  /** The way on, under every step. */
  const onward = (step: Step) => `<div class="onward" data-after="${step}"><span class="todo" role="status"></span><a class="go sun" hidden></a><button class="go sun"></button></div>`;
  const panel = (step: Step, html: string) => `<div class="panel" data-step="${step}" tabindex="-1" hidden>${html}${onward(step)}</div>`;
  // every stage stays on the page, because the simulations look for their boxes when it loads; only one is shown
  const stage = (n: number) => {
    const s = n ? stages[n - 1] : null, m = s?.mission ? all[n - 1] : null, part = s ?? intro, steps = stepsOf(track, n), on = n === here;
    return `<section class="stage lesson" id="${n ? `s${n}` : 'robot'}" style="--c:${s?.color ?? '#f43f5e'}"${on ? '' : ' hidden'}>
  <div class="crumbs"><a href="${home(track)}">← All stages</a><span class="how">${barHtml('Progress of this stage')}<b class="pct"></b><span class="of"></span></span><span class="hop">${n ? `<a href="${stageLink(track, n - 1)}" aria-label="Go to ${called(n - 1)}">‹ ${called(n - 1)}</a>` : ''}${n < N ? `<a href="${stageLink(track, n + 1)}" aria-label="Go to ${called(n + 1)}">${called(n + 1)} ›</a>` : ''}</span></div>
  <div class="stage-head"><div class="big">${s?.emoji ?? '🤖'}</div><div><div class="no">${s ? `<b>STAGE ${n}</b> OF ${N} · ${s.kick}` : 'START HERE'}</div><h1>${title(n)}</h1></div><div class="meta">⏱ ${s ? `${s.time}<br>${s.tag}` : '5 min<br>🎬 Video'}</div></div>
  <ol class="path" aria-label="Steps of this stage">${steps.map((k, i) => `<li><button data-go="${k}"><span class="mark" data-n="${i + 1}" aria-hidden="true"></span><span class="e" aria-hidden="true">${STEP[k][0]}</span><b>${STEP[k][1]}</b><span class="sr"></span></button></li>`).join('')}</ol>
  ${panel('video', `<p class="lead">${part.lead}</p>${on ? videoBox(`${track}-${n || 'intro'}`, title(n), part.video) : ''}`)}
  ${panel('theory', `<div class="cols">${talk(part.theory, part.remember)}${lab(part.labTitle, part.lab)}</div>`)}
  ${s ? panel('quiz', `<div class="card quiz" data-stage="${n}"><h3>✏️ Quick check</h3><p class="rule-line">${s.quiz.length} questions. Your <b>first</b> answer counts. With <b>${PASS * 100} %</b> (${needed(s.quiz.length)} right) this step is done. Try as often as you like.</p></div>`) : ''}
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
  <span class="badges" title="Finished stages">🏅 <span id="badgeCount">0</span>/${N}</span>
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
      <div class="hero-bar" id="heroBar" hidden>${barHtml('Progress of this level')}<b></b></div>
      <div class="buttons"><a class="go sun" id="goOn" href="${stageLink(track, 0)}">Start exploring ✨</a><a class="go ghost" href="#map">🗺️ See all stages</a></div>
      ${signedOut ? '<p class="small signin-note">👤 <b>Sign in to start.</b> <a href="account.html#signup">Make a free account</a> or <a href="account.html#signin">sign in</a>. It keeps your progress on every computer.</p>' : ''}
      <p class="small">🔌 Got an SO-101 on your desk? Read the <a href="#safety"><b>safety rules</b></a> first, then choose <b>Connect my arm</b>. New arm? <a href="calibrate.html"><b>Calibrate it</b></a> first. No arm? Everything also works on screen.</p>
    </div>
    <div class="exa-stage"><div class="bubble">${hero.exa}</div><div class="arm-box" id="hero-arm"><img src="arm.webp" alt="The SO-101 follower arm: cream body, grey forearm and orange gripper" width="954" height="882"></div></div>
  </div>
  <div class="wrap one"><section class="map" id="map" aria-label="Your progress">
    <div class="map-top"><h2>🗺️ All stages and your progress</h2><div class="overall">${barHtml(`Progress of the ${level.name.slice(3)} level`, 'allBar')}<b id="allPct"></b></div></div>
    <ul class="tally" id="tally"></ul>
    <p>Every stage is open: start where you like. Each one has four steps: ${Object.values(STEP).map(([e, t]) => `${e} <b>${t}</b>`).join(' → ')}.</p>
    <ol class="cards">${pages.map((n) => { const m = n && stages[n - 1].mission ? all[n - 1] : null; return `<li class="sc" data-s="${n}" style="--c:${n ? stages[n - 1].color : '#f43f5e'}">
      <a class="sc-main" href="${stageLink(track, n)}"><span class="num">${n || '★'}</span><span class="sc-t"><small>${n ? `Stage ${n}` : 'Start here'}</small><b>${title(n)}</b></span><span class="em" aria-hidden="true">${n ? stages[n - 1].emoji : '🤖'}</span></a>
      <div class="sc-bar">${barHtml(`Progress of ${called(n)}`)}<b class="pct"></b></div>
      <div class="sc-steps">${stepsOf(track, n).filter((k) => k !== 'mission').map((k) => `<a href="${stageLink(track, n, k)}" data-k="${k}"><i aria-hidden="true"></i>${STEP[k][1]}<span class="sr"></span></a>`).join('')}</div>
      ${m ? `<a class="sc-m" href="${stageLink(track, n, 'mission')}" data-k="mission"><i aria-hidden="true"></i><span>Mission: ${m.title}</span><span class="sr"></span></a>` : ''}
    </li>`; }).join('')}<li class="sc cup" style="--c:#1f2638"><a class="sc-main" href="#cert"><span class="num">🏆</span><span class="sc-t"><small>Final</small><b>Your certificate</b></span></a><p id="cupText"></p></li></ol>
    <div class="others"><b>All robots and levels</b>${([['basic', '🌱 Basic', './'], ['middle', '🌿 Intermediate', 'intermediate.html'], ['planar', '📐 Planar robot', 'planar.html']] as const).map(([t, name, to]) => `<a href="${to}" data-t="${t}"><span>${name}</span>${barHtml(`Progress: ${name.slice(3)}`)}<b class="pct"></b></a>`).join('')}</div>
  </section></div>
</header>
<main class="wrap">
${pages.map(stage).join('\n')}
<div id="home"${here === null ? '' : ' hidden'}>
<section class="stage" id="cert" style="--c:#1f2638">
  <div class="stage-head"><div class="big" style="background:#fde68a">🏆</div><div><div class="no">FINAL</div><h2>Your certificate</h2></div></div>
  <div class="cert-wrap">
    <div class="card">
      <div class="talk"><div class="face exa-face"></div><div class="bubble"><p style="margin:0" id="c-exa"></p></div></div>
      <p style="margin:18px 0 8px;font-weight:700"><label for="c-name">Name on the certificate</label></p>
      <input class="name-in" id="c-name" placeholder="Your name" maxlength="28" autocomplete="off">
      <div class="buttons" style="margin-top:14px"><button class="go sun" id="c-print">🖨️ Print certificate</button></div>
      <p class="small">Your name and progress are kept in your account. <span id="c-hint"></span></p>
    </div>
    <div class="cert" id="certCard"><div class="t">CERTIFICATE <span id="c-kind"></span></div><h3>🤖 Robot Explorer</h3><div class="name" id="c-show">Explorer</div><p id="c-text"></p><div class="stamps" id="c-stamps" role="img"></div><p>${level.topics}</p><p style="margin-top:14px;font-weight:800;color:var(--ink)" id="c-date"></p><p style="font-size:13px">Exa, your robot guide 🤖 · Exacta Robotics</p></div>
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
  /** The first page: every stage with its steps, its mission and how much is done. */
  const map = () => {
    const next = nextStage(progress, track), whole = levelPart(progress, track), won = badges(progress, track);
    document.querySelectorAll<HTMLElement>('.sc[data-s]').forEach((li) => {
      const n = Number(li.dataset.s), p = stagePart(progress, track, n);
      li.classList.toggle('done', p.percent === 100);
      li.classList.toggle('now', n === next);
      bar(li.querySelector('.pbar')!, p.percent);
      li.querySelector('.pct')!.textContent = p.percent === 100 ? '✓ Done' : `${p.percent} %`;
      li.querySelectorAll<HTMLElement>('[data-k]').forEach((a) => {
        const ready = done(progress, track, n, a.dataset.k as Step);
        a.classList.toggle('done', ready);
        a.querySelector('.sr')!.textContent = ready ? ' (done)' : ' (not done yet)';
      });
    });
    bar($('allBar'), whole.percent);
    $('allPct').textContent = `${whole.percent} %`;
    $('tally').innerHTML = `<li>🏅 <b>${won} of ${N}</b> stages finished</li>` + (['video', 'theory', 'quiz', 'mission'] as const).map((k) => { const p = stepPart(progress, track, k); return `<li>${STEP[k][0]} <b>${p.done} of ${p.total}</b> ${{ video: 'videos', theory: 'lessons', quiz: 'quick checks', mission: 'missions' }[k]}</li>`; }).join('');
    $('cupText').textContent = whole.percent === 100 ? '🎉 Complete! Print it now.' : `It shows your ${whole.percent} %, and grows with every step.`;
    document.querySelectorAll<HTMLElement>('.others a').forEach((a) => { const p = levelPart(progress, a.dataset.t as 'basic' | 'middle' | 'planar'); bar(a.querySelector('.pbar')!, p.percent); a.querySelector('.pct')!.textContent = `${p.percent} %`; });
    $('heroBar').hidden = !whole.done;
    bar($('heroBar').firstElementChild!, whole.percent);
    $('heroBar').querySelector(':scope > b')!.textContent = `${whole.percent} % done · ${won} of ${N} stages`;
    const a = $<HTMLAnchorElement>('goOn');
    a.href = go(next);
    a.textContent = next === null ? '🏆 Your certificate' : whole.done ? `Continue: ${called(next)} →` : 'Start exploring ✨';
    // the missions button: the first mission that isn't done
    const m = all.find((x) => !progress.stars[x.key]) ?? all.at(-1);
    $<HTMLAnchorElement>('toMissions').href = `missions.html?m=${here && all[here - 1] ? key(here) : m?.key ?? key(1)}`;
  };

  // ---- one stage, one step at a time ----
  let step: Step | null = null, broken = false, left: Left | null = null;
  const box = here === null ? null : document.getElementById(here ? `s${here}` : 'robot')!;
  /** The countdown changes every second: only the text, never the buttons. */
  const watching = () => {
    if (!box) return;
    const todo = box.querySelector('.panel[data-step="video"] .todo')!, s = left?.seconds ?? 0;
    todo.innerHTML = done(progress, track, here!, 'video') ? '✅ Watched'
      : broken ? 'The video can’t be played here. You can go on without it.'
      : left?.missed ? `You skipped a part: ${s} s are missing. <button class="linky">▶ Play it now</button>`
      : `Watch the whole video to tick this step.${left ? ` <b aria-hidden="true">${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} to go</b>` : ''}`;
    const again = todo.querySelector('button');
    if (again) again.onclick = () => left?.missed?.();
  };
  const lesson = () => {
    if (!box) return;
    const n = here!, p = stagePart(progress, track, n), steps = stepsOf(track, n);
    step ??= nextStep(progress, track, n) ?? 'video';
    const how = box.querySelector('.how')!;
    bar(how.querySelector('.pbar')!, p.percent);
    how.querySelector('.pct')!.textContent = `${p.percent} %`;
    how.querySelector('.of')!.textContent = `${p.done} of ${p.total} steps`;
    box.querySelectorAll<HTMLButtonElement>('.path [data-go]').forEach((b) => {
      const s = b.dataset.go as Step, ready = done(progress, track, n, s);
      b.classList.toggle('on', s === step);
      b.classList.toggle('done', ready);
      if (s === step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.querySelector('.sr')!.textContent = ready ? ', done' : '';
    });
    const open = steps.filter((s) => !done(progress, track, n, s));
    box.querySelectorAll<HTMLElement>('.panel').forEach((panel) => {
      const s = panel.dataset.step as Step, ready = done(progress, track, n, s), after = steps[steps.indexOf(s) + 1] as Step | undefined;
      const foot = panel.querySelector<HTMLElement>('.onward')!, todo = foot.querySelector('.todo')!, a = foot.querySelector('a')!, b = foot.querySelector('button')!;
      panel.hidden = s !== step;
      if (s === 'mission') {
        a.hidden = false;
        a.href = `missions.html?m=${key(n)}`;
        a.textContent = ready ? '🚀 Do the mission again' : '🚀 Go to the mission →';
        a.classList.toggle('ghost', ready);
        b.classList.toggle('ghost', !ready);
      }
      todo.innerHTML = s === 'theory' ? (ready ? '✅ Lesson done' : 'Read, and try the simulation. Then go on.')
        : s === 'quiz' ? (ready ? '✅ Quick check passed' : `Answer all questions. ${PASS * 100} % right finishes this step.`)
        : ready ? '✅ Mission done' : 'Run the mission to finish this step.';
      // the last step says what is still missing in this stage
      const rest = open.filter((x) => x !== s);
      if (!after && n) todo.innerHTML = !open.length ? `🎉 Stage ${n} is finished!` : ready && rest.length ? `Still open here: ${rest.map((x) => `<button class="linky" data-to="${x}">${STEP[x][0]} ${STEP[x][1]}</button>`).join(' ')}` : todo.innerHTML;
      todo.querySelectorAll<HTMLElement>('[data-to]').forEach((x) => (x.onclick = () => turn(x.dataset.to as Step)));
      if (s === 'quiz') b.classList.toggle('ghost', !ready);
      b.textContent = after ? `${s === 'theory' && !ready ? 'I’ve got it. ' : ''}Next: ${STEP[after][0]} ${STEP[after][1]} →` : n === N ? '🏆 Your certificate →' : `Next: stage ${n + 1} →`;
      b.onclick = () => {
        if (s === 'video' && broken) mark('video');
        if (s === 'theory') mark('theory'); // it is read when the student says so
        if (after) turn(after); else location.href = go(n === N ? null : n + 1);
      };
    });
    watching();
  };
  /** Something was finished. The last missing step finishes the stage. */
  const earned = (text: string, ms: number) => {
    save();
    show();
    if (!stageDone(progress, track, here!)) return toast(text, ms);
    confetti();
    toast(finished(progress, track) !== null ? '🏆 All stages finished! Your certificate is complete.' : here ? `🏅 Stage ${here} is finished!` : '🎉 You are ready for stage 1!', 4000);
  };
  const mark = (s: 'video' | 'theory') => {
    if (done(progress, track, here!, s)) return;
    progress.steps[stepKey(track, here!, s)] = Date.now();
    earned(s === 'video' ? '✅ Video watched' : '✅ Lesson done', 3000);
  };
  /** Turns to another step. The back button turns back. */
  const turn = (s: Step, remember = true) => {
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
    watchVideo(box.querySelector<HTMLElement>('[data-video]')!, { get: watched, keep: keepWatched }, () => mark('video'), () => { broken = true; watching(); }, (l) => { const same = l.seconds === left?.seconds && !l.missed === !left?.missed; left = l; if (!same) watching(); });
    addEventListener('popstate', () => { const s = new URLSearchParams(location.search).get('step') as Step; turn(stepsOf(track, here!).includes(s) ? s : 'video', false); });
  }
  // back from a mission: what was done there counts here too
  addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

  const show = () => {
    const n = badges(progress, track), whole = levelPart(progress, track), ready = finished(progress, track) !== null;
    $('badgeCount').textContent = String(n);
    $('c-date').textContent = new Date(finished(progress, track) ?? Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    $<HTMLButtonElement>('c-print').disabled = !whole.done;
    $('c-print').textContent = ready ? '🖨️ Print certificate' : '🖨️ Print my progress so far';
    $('c-hint').textContent = ready ? 'One A4 page, landscape.' : whole.done ? `Finish all ${N} stages, and it becomes the certificate of completion.` : 'It starts to fill with your first step.';
    map();
    lesson();
    $('c-exa').innerHTML = !ready ? `Your certificate grows with you. ${whole.done ? `You have done <b>${whole.done} of ${whole.total}</b> steps. Keep going!` : 'Every step you finish shows up here.'}`
      : track === 'basic' ? 'All six stages! Great work, explorer! 🎉 The <a href="intermediate.html"><b>Intermediate level</b></a> shows you the maths behind all this.' : 'All twelve stages! You now know more about robots than most adults! 🎉 The <a href="advanced.html"><b>Advanced level</b></a> is coming soon.';
    $('c-kind').textContent = ready ? 'OF COMPLETION' : 'OF PROGRESS';
    $('c-stamps').innerHTML = stages.map((_, i) => { const p = stagePart(progress, track, i + 1).percent; return `<span class="${p === 100 ? 'full' : ''}" style="--p:${p}%"><b>${p === 100 ? '✓' : i + 1}</b></span>`; }).join('');
    $('c-stamps').setAttribute('aria-label', `${n} of ${N} stages finished`);
    $('c-text').textContent = ready ? `completed all ${N} stages of the ${level.cert}.` : `has finished ${n} of ${N} stages of the ${level.cert}: ${whole.percent} % of all steps.`;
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
    earned('🎉 Quick check passed!', 3000);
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
