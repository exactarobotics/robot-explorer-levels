// Builds a guide page (Basic or Intermediate) from its lessons: video, theory,
// simulation, quiz and mission for every stage. Structure adapted from WebRobot's
// student guide (MIT, Copyright (c) 2026 ailab-kr contributors).
import type { Pose } from '../arm.ts';
import { $, account, confetti, faces, news, progress, save, still, stopButton, toast, usbButton } from '../common.ts';
import { BASIC, MIDDLE } from '../missions/index.ts';
import { keyOf, mine } from '../progress.ts';
import { flips, scoredQuizzes, type Question } from '../quizzes.ts';
import { usb } from '../robot.ts';
import { arm3d } from '../scene/scene.ts';
import { playVideos, videoBox } from '../videos.ts';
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
  const stage = (s: Stage, i: number) => {
    const n = i + 1, m = s.mission ? all[i] : null;
    return `<section class="stage" id="s${n}" style="--c:${s.color}">
  <div class="stage-head"><div class="big">${s.emoji}</div><div><div class="no">STAGE ${n} · ${s.kick}</div><h2>${names[i][1]}</h2></div><div class="meta">⏱ ${s.time}<br>${s.tag}</div></div>
  <p class="lead">${s.lead}</p>
  ${videoBox(`${track}-${n}`, names[i][1], s.video)}
  <div class="cols">${talk(s.theory, s.remember)}${lab(s.labTitle, s.lab)}</div>
  <div class="lower">
    <div class="card quiz" data-stage="${n}"><h3>❓ Quiz</h3></div>
    <div class="card mission"><h3 style="margin:0">🚀 Mission</h3>
      ${m ? `<div class="m"><span class="n">M${n}</span><div><b>${m.title}</b>${s.mission}</div><a href="missions.html?m=${m.key}">Open →</a></div>` : '<p style="margin:0">No mission here. Solve the quiz, and you have finished the Intermediate level.</p>'}
      <details class="teacher"><summary>👩‍🏫 Teacher tips</summary><ul>${s.tips.map((t) => `<li>${t}</li>`).join('')}</ul></details>
    </div>
  </div>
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
  <a class="go" href="${missions}" aria-label="Go to the missions">🤖 <span class="lbl">Missions →</span></a>
</div></div>
<header class="hero">
  <div class="wrap">
    <div>
      <p class="chip">${level.name} level</p>
      <h1>${hero.title}</h1>
      <p>${hero.text}</p>
      <div class="buttons"><a class="go sun" href="#robot">Start exploring ✨</a><a class="go ghost" href="#safety">Read the safety rules first</a></div>
      <p class="small">🔌 Got an SO-101 on your desk? Choose <b>Connect my arm</b>. New arm? <a href="calibrate.html"><b>Calibrate it</b></a> first. No arm? Everything also works on screen.</p>
    </div>
    <div class="exa-stage"><div class="bubble">${hero.exa}</div><div class="arm-box" id="hero-arm"><img src="arm.webp" alt="The SO-101 follower arm: cream body, grey forearm and orange gripper" width="954" height="882"></div></div>
  </div>
  <div class="wrap one"><nav class="map" aria-label="Explorer map"><h2>🗺️ Explorer map</h2><p>Go in order, or start with whatever makes you curious. A circle gets its ✓ when you solve that stage’s quiz.</p>
    <div class="nodes n${N}">${stages.map((s, i) => `<a class="node" href="#s${i + 1}" data-s="${i + 1}" style="--c:${s.color}"><span class="dot">${s.emoji}</span><span class="no">STAGE ${i + 1}</span><span class="lbl">${names[i][1]}</span></a>`).join('')}<a class="node" href="#cert" style="--c:#1f2638"><span class="dot">🏆</span><span class="no">FINAL</span><span class="lbl">Certificate</span></a></div>
  </nav></div>
</header>
<main class="wrap">
<section class="stage" id="robot" style="--c:#f43f5e">
  <div class="stage-head"><div class="big">🤖</div><div><div class="no">START HERE</div><h2>${intro.title}</h2></div><div class="meta">⏱ 5 min<br>🎬 Video</div></div>
  <p class="lead">${intro.lead}</p>
  ${videoBox(`${track}-intro`, intro.title, intro.video)}
  <div class="cols">${talk(intro.theory, intro.remember)}${lab(intro.labTitle, intro.lab)}</div>
</section>
${stages.map(stage).join('\n')}
<section class="stage" id="cert" style="--c:#1f2638">
  <div class="stage-head"><div class="big" style="background:#fde68a">🏆</div><div><div class="no">FINAL</div><h2>Your certificate</h2></div></div>
  <div class="cert-wrap">
    <div class="card">
      <div class="talk"><div class="face exa-face"></div><div class="bubble"><p style="margin:0">${track === 'basic' ? 'All six badges? Great work, explorer! 🎉 The <a href="intermediate.html"><b>Intermediate level</b></a> shows you the maths behind all this.' : 'All twelve badges? You now know more about robots than most adults! 🎉 The <a href="advanced.html"><b>Advanced level</b></a> is coming soon.'}</p></div></div>
      <p style="margin:18px 0 8px;font-weight:700"><label for="c-name">Name on the certificate</label></p>
      <input class="name-in" id="c-name" placeholder="Your name" maxlength="28" autocomplete="off">
      <div class="buttons" style="margin-top:14px"><button class="go sun" id="c-print">🖨️ Print certificate</button></div>
      <p class="small">Your name and badges are kept in this browser, and in your account if you sign in. Collect all ${N} badges for the gold border.</p>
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
</main>
<footer>Robot Explorer · Exacta Robotics · <a href="${missions}">Missions</a> · <a href="calibrate.html">Calibrate your arm</a><br>Adapted from <a href="https://github.com/ailab-kr/webrobot">WebRobot</a> by ailab-kr (MIT). Robot arm model: <a href="https://github.com/TheRobotStudio/SO-ARM100">SO-ARM100</a> by TheRobotStudio (Apache-2.0). <a href="licenses.txt">Licences</a></footer>`;

  faces();
  playVideos();
  usbButton();
  stopButton();
  account();
  flips(words, 'words-cards');

  // ---- badges and certificate ----
  const show = () => {
    const n = mine(progress.badges, track);
    $('badgeCount').textContent = String(n);
    document.querySelectorAll<HTMLElement>('.node[data-s]').forEach((a) => a.classList.toggle('done', !!progress.badges[key(Number(a.dataset.s))]));
    $('c-stamps').textContent = stages.map((_, i) => (progress.badges[key(i + 1)] ? '🏅' : '⚪')).join('');
    $('c-text').textContent = n === N ? `completed all ${N} stages of the ${level.cert}.` : `has earned ${n} of ${N} badges in the ${level.cert}.`;
    $('certCard').style.boxShadow = n === N ? '8px 8px 0 #f59e0b, 0 0 0 6px #fde68a' : '';
  };
  const name = $<HTMLInputElement>('c-name');
  const showName = () => { $('c-show').textContent = progress.name || 'Explorer'; };
  name.value = progress.name;
  name.oninput = () => { progress.name = name.value.trim(); showName(); save(); };
  news.addEventListener('progress', () => { if (document.activeElement !== name) name.value = progress.name; showName(); show(); });
  $('c-date').textContent = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  $('c-print').onclick = () => print();
  show();
  showName();
  scoredQuizzes(stages.map((s) => s.quiz), (n) => {
    if (progress.badges[key(n)]) return;
    progress.badges[key(n)] = Date.now();
    save();
    show();
    confetti();
    const have = mine(progress.badges, track);
    toast(have === N ? `🏆 All ${N} badges! Your certificate has its gold border.` : `🏅 Stage ${n} badge earned (${have}/${N})`);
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
  // the page was empty when the browser looked for #s3
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
}
