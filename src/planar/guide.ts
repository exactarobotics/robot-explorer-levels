// The planar robot's guide: six stages with an experiment each.
import { studyNeedsAccount } from '../account.ts';
import { animate } from '../canvas.ts';
import { $, account, ask, bar, confetti, faces, levels, news, progress, save, still, stopButton, toast } from '../common.ts';
import { finished, levelPart } from '../path.ts';
import { zone } from '../zone.ts';
import { keyOf, mine } from '../progress.ts';
import { flips, quizzes } from '../quizzes.ts';
import { smooth, Stopped } from '../robot.ts';
import { bendOf, chain, clash, fk, free, turn, ik, ikAny, INFO, inside, JOINTS, LIMITS, LINKS, MAT, reach, START, type Angles, type Bend, type Joint, type Links, type Point } from './kin.ts';
import { label, line, mat, paper, robot, spot } from './mat.ts';
import { followPlanar, planarButton, planarUsb } from './usb.ts';
import { QUIZ, WORDS } from './quiz.ts';

studyNeedsAccount();

const BLUE = '#2563eb', GREEN = '#0c9468', PURPLE = '#7c3aed', RED = '#e11d48';
const onLevel: (() => void)[] = [];
const cm = (v: number) => v.toFixed(1).replace('-', '−');
const deg = (v: number) => `${Math.round(v)}°`.replace('-', '−').replace('−0°', '0°');
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const between = (a: Angles, b: Angles, s: number) => Object.fromEntries(JOINTS.map((j) => [j, a[j] + (b[j] - a[j]) * s])) as Angles;
/** Calls `each` with 0…1 for `ms`, then `end`. Returns a way to stop it. */
function play(ms: number, each: (s: number) => void, end: () => void = () => {}) {
  const t0 = performance.now();
  let id = requestAnimationFrame(function tick(now) {
    const s = Math.min(1, Math.max(0, now - t0) / ms);
    each(s);
    if (s < 1) id = requestAnimationFrame(tick);
    else end();
  });
  return () => cancelAnimationFrame(id);
}
faces();
let stopRobot: AbortController | null = null;
stopButton(() => stopRobot?.abort());
planarButton();
const onRobot: ((q: Angles) => void)[] = [];
followPlanar((q) => onRobot.forEach((f) => f(q)));
document.querySelectorAll('[data-len]').forEach((el) => { const k = (el as HTMLElement).dataset.len!; el.textContent = k === 'all' ? String(reach()) : String(LINKS[Number(k)]); });

// ---- badges and certificate --------------------------------------------------
const count = () => mine(progress.badges, 'planar');
function showBadges() {
  const n = count(), has = (s: string | number) => !!progress.badges[`p${s}`];
  $('badgeCount').textContent = String(n);
  $('c-date').textContent = new Date(finished(progress, 'planar') ?? Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  $<HTMLButtonElement>('c-print').disabled = !n;
  bar($('allBar'), levelPart(progress, 'planar').percent);
  $('allPct').textContent = `${n} of 6`;
  $('c-print').textContent = n < 6 ? '🖨️ Print my progress so far' : '🖨️ Print certificate';
  document.querySelectorAll<HTMLElement>('.node[data-s]').forEach((a) => a.classList.toggle('done', has(a.dataset.s!)));
  $('c-stamps').textContent = [1, 2, 3, 4, 5, 6].map((s) => (has(s) ? '🏅' : '⚪')).join('');
  $('c-text').textContent = n === 6 ? 'completed all six stages of the Planar Robot guide.' : `has earned ${n} of 6 badges in the Planar Robot guide.`;
  $('certCard').style.boxShadow = n === 6 ? '8px 8px 0 #f59e0b, 0 0 0 6px #fde68a' : '';
}
function earn(stage: number) {
  const key = keyOf('planar', stage);
  if (progress.badges[key]) return;
  progress.badges[key] = Date.now();
  save();
  showBadges();
  confetti();
  const n = count();
  toast(n === 6 ? '🏆 All six badges! Your certificate is ready to print.' : `🏅 Stage ${stage} badge earned (${n}/6)`);
}
showBadges();
const nameIn = $<HTMLInputElement>('c-name');
const showName = () => { $('c-show').textContent = progress.name || 'Explorer'; };
nameIn.value = progress.name;
nameIn.oninput = () => { progress.name = nameIn.value.trim(); showName(); save(); };
showName();
news.addEventListener('progress', () => {
  if (document.activeElement !== nameIn) nameIn.value = progress.name;
  showName();
  showBadges();
});
$('c-print').onclick = () => { location.href = 'certificate.html?level=planar&print'; };
quizzes(QUIZ, earn);
flips(WORDS);

// ---- the hero: the robot draws a flower -------------------------------------------
{
  const flower = (s: number): Point => { const a = 2 * Math.PI * s, r = 5 + 2.6 * Math.cos(5 * a); return { x: 1 + r * Math.cos(a), y: 19.5 + r * Math.sin(a) }; };
  const all = Array.from({ length: 241 }, (_, i) => flower(i / 240));
  const show = (s: number) => {
    paper(m);
    line(m, all.slice(0, Math.max(1, Math.round(s * 240))), '#f43f5e', 3.5);
    robot(m, ikAny(flower(s), 'right')!);
  };
  const m = mat('hero', () => show(still ? 1 : 0));
  // draws for 9 seconds, then admires it for 2
  if (!still) animate(m, (now) => show(Math.min(1, (now / 9000) % 1.22)));
}

// ---- stage 1: three sliders ----------------------------------------------------------
{
  const q: Angles = { ...START }, goal = fk({ base: 125, elbow: -50, wrist: -35 });
  let done = false;
  const m = mat('joints', () => show());
  $('sliders').innerHTML = JOINTS.map((j) => `<label>${INFO[j].emoji} ${INFO[j].name}<span id="v-${j}"></span><input type="range" id="s-${j}" min="${LIMITS[j][0]}" max="${LIMITS[j][1]}" aria-label="${INFO[j].name}"></label>`).join('');
  const LEGEND = '<i></i> The joint can go here now &nbsp; <i class="no"></i> The arm itself or the edge of the mat is in the way', note = document.createElement('p');
  note.className = 'freenote';
  note.setAttribute('aria-live', 'polite');
  note.innerHTML = LEGEND;
  $('sliders').after(note);
  const input = (j: Joint) => $<HTMLInputElement>(`s-${j}`);
  function show() {
    paper(m);
    spot(m, goal, done ? '#10b981' : '#f59e0b', 1.3, done ? '🎉' : '⭐ here');
    robot(m, q);
    for (const j of JOINTS) { input(j).value = String(q[j]); $(`v-${j}`).textContent = deg(q[j]); zone(input(j), free(q, j)); }
    if (!done && apart(fk(q), goal) < 1) {
      done = true;
      $('j-goal').innerHTML = '🎉 <b>You got there!</b> You searched for the angles by hand. In stage 5 the robot works them out by itself.';
      confetti();
      show();
    }
  }
  for (const j of JOINTS) input(j).oninput = () => {
    const r = turn(q, j, Number(input(j).value));
    q[j] = r.v;
    show();
    note.classList.toggle('stop', !!r.why);
    note.innerHTML = r.why ? `✋ <b>${INFO[j].name} stops at ${Math.round(r.v)}°</b>: ${r.why}. Move another joint first.` : LEGEND;
  };
  $('j-reset').onclick = () => { Object.assign(q, START); show(); };
  onRobot.push((real) => { Object.assign(q, real); show(); });
  planarUsb.addEventListener('change', () => {
    const real = !!planarUsb.robot;
    $('j-real').hidden = !real;
    $('j-reset').hidden = real;
    for (const j of JOINTS) input(j).disabled = real;
  });
  $('j-relax').onclick = () => planarUsb.robot?.relax().then(() => toast('✋ The robot is loose. Put the pen on the star!'), (e) => toast(`⚠️ ${e.message}`, 6000));
}

// ---- stage 2: find the place ------------------------------------------------------------
{
  let polar = false, goal: Point = { x: 12, y: 17 }, last: Point | null = null, right = 0, locked = false;
  const m = mat('map', () => show());
  const polarOf = (p: Point) => ({ r: Math.hypot(p.x, p.y), a: (Math.atan2(p.y, p.x) * 180) / Math.PI });
  function show() {
    paper(m);
    if (last) {
      if (polar) line(m, [{ x: 0, y: 0 }, last], PURPLE, 2.5);
      else { line(m, [{ x: 0, y: 0 }, { x: last.x, y: 0 }], BLUE, 3.5); line(m, [{ x: last.x, y: 0 }, last], GREEN, 3.5); }
      spot(m, last, locked ? '#10b981' : RED, 0.8);
    }
    if (locked) spot(m, goal, '#10b981', 1.2, '✓');
  }
  const words = () => {
    const { r, a } = polarOf(goal);
    $('c-goal').innerHTML = polar ? `Tap the point <b>${Math.round(r)} cm</b> from the base at <b>${Math.round(a)}°</b>` : `Tap the point <b>x = ${deg(goal.x).slice(0, -1)}, y = ${goal.y}</b>`;
    $('c-score').textContent = `${'⭐'.repeat(Math.min(3, right))}${'☆'.repeat(Math.max(0, 3 - right))}`;
  };
  function next() {
    locked = false;
    last = null;
    if (polar) {
      const r = 10 + 5 * Math.floor(Math.random() * 4), a = (15 * (1 + Math.floor(Math.random() * 11)) * Math.PI) / 180;
      goal = { x: r * Math.cos(a), y: r * Math.sin(a) };
    } else goal = { x: Math.round(Math.random() * 48 - 24) || 7, y: Math.round(4 + Math.random() * 23) };
    $('c-say').textContent = polar ? 'Follow the red line with that number, then count outwards from the base.' : 'Start at the base. Go sideways first, then forward.';
    words();
    show();
  }
  m.cv.addEventListener('click', (e) => {
    if (locked) return;
    const p = m.at(e as PointerEvent);
    if (Math.abs(p.x) > MAT.x + 1 || p.y < -1 || p.y > MAT.y + 1) return;
    last = p;
    const off = apart(p, goal), { r, a } = polarOf(p);
    if (off < Math.max(1.2, 9 / m.s)) {
      locked = true;
      right++;
      $('c-say').textContent = right === 3 ? '🎉 Three in a row on the map. You can read the robot’s mat!' : '✅ That’s it!';
      if (right === 3) confetti();
      words();
      setTimeout(next, right === 3 ? 2600 : 1100);
    } else $('c-say').textContent = `You tapped ${polar ? `${r.toFixed(0)} cm at ${a.toFixed(0)}°` : `x = ${cm(p.x)}, y = ${cm(p.y)}`}. That is ${off.toFixed(0)} cm away. Try again.`;
    show();
  });
  document.querySelectorAll<HTMLElement>('[data-coord]').forEach((b) => (b.onclick = () => {
    polar = b.dataset.coord === 'polar';
    document.querySelectorAll('[data-coord]').forEach((x) => x.classList.toggle('on', x === b));
    next();
  }));
  $('c-skip').onclick = next;
  words();
}

// ---- stage 3: predict where the pen ends up -----------------------------------------------
{
  let q: Angles = { base: 90, elbow: -45, wrist: 0 }, flag: Point | null = null, shown = 0, stop = () => {};
  const from: Angles = { base: 90, elbow: 0, wrist: 0 };
  const m = mat('fk', () => show());
  function show() {
    paper(m);
    const now = between(from, q, smooth(shown));
    robot(m, now, { ghost: shown === 0 });
    if (shown === 1) {
      const p = chain(q);
      p.slice(1).forEach((b, i) => line(m, [p[i], b], [BLUE, GREEN, PURPLE][i], 4));
      spot(m, p[3], '#ff6a1c', 0.9, `(${cm(p[3].x)}, ${cm(p[3].y)})`);
    }
    if (flag && shown < 1) label(m, { x: flag.x, y: flag.y - 1.6 }, '🚩');
    if (flag) spot(m, flag, RED, 0.5);
  }
  function table() {
    const p = chain(q);
    let sum = 0;
    $('f-table').innerHTML = `<tr><th>Link</th><th>points to</th><th>x</th><th>y</th></tr>${JOINTS.map((j, i) => {
      sum += q[j];
      const c = ['#2563eb', '#0c9468', '#7c3aed'][i], v = shown === 1;
      return `<tr style="--c:${c}"><td><i></i>${i + 1} · ${LINKS[i]} cm</td><td>${progress.level === 1 ? deg(sum) : JOINTS.slice(0, i + 1).map((k) => deg(q[k])).join(' + ').replaceAll('+ −', '− ') + (i ? ` = ${deg(sum)}` : '')}</td><td>${v ? cm(p[i + 1].x - p[i].x) : '?'}</td><td>${v ? cm(p[i + 1].y - p[i].y) : '?'}</td></tr>`;
    }).join('')}<tr><td colspan="2"><b>The pen</b></td><td><b>${shown === 1 ? cm(p[3].x) : '?'}</b></td><td><b>${shown === 1 ? cm(p[3].y) : '?'}</b></td></tr>`;
  }
  function next() {
    stop();
    const pick = (a: number[]) => a[Math.floor(Math.random() * a.length)];
    let p: Point;
    do {
      q = { base: pick([30, 45, 60, 90, 120, 135, 150]), elbow: pick([-90, -60, -45, 0, 45, 60, 90]), wrist: pick(progress.level === 1 ? [0] : [-45, 0, 45]) };
      p = fk(q);
    } while (p.y < 2 || Array.from({ length: 21 }, (_, i) => clash(between(from, q, i / 20))).some(Boolean));
    flag = null;
    shown = 0;
    $('f-say').innerHTML = `Base <b>${deg(q.base)}</b>, elbow <b>${deg(q.elbow)}</b>, wrist <b>${deg(q.wrist)}</b>. Tap where the pen will be.`;
    $<HTMLButtonElement>('f-go').disabled = true;
    table();
    show();
  }
  m.cv.addEventListener('click', (e) => {
    if (shown) return;
    flag = m.at(e as PointerEvent);
    $<HTMLButtonElement>('f-go').disabled = false;
    show();
  });
  $('f-go').onclick = () => {
    if (shown || !flag) return;
    $<HTMLButtonElement>('f-go').disabled = true;
    const target = flag;
    stop = play(still ? 1 : 1400, (s) => { shown = Math.max(s, 0.001); show(); }, () => {
      const off = apart(target, fk(q));
      table();
      $('f-say').innerHTML = off < 3 ? `🎯 <b>${off.toFixed(1)} cm away. Great guess!</b>` : `Your flag is <b>${off.toFixed(1)} cm</b> away. Follow the coloured lines from the base to see why.`;
      if (off < 3) confetti();
    });
  };
  $('f-new').onclick = next;
  onLevel.push(table);
  $('f-say').innerHTML = `Base <b>90°</b>, elbow <b>−45°</b>, wrist <b>0°</b>. Tap where the pen will be.`;
}

// ---- stage 4: which points can it reach? --------------------------------------------------------
{
  const STARS: Point[] = [{ x: -4, y: 5 }, { x: 24, y: 17 }, { x: -23, y: 19 }, { x: 9, y: 12 }], MOST = 32;
  const l: Links = [...LINKS];
  let dots: Point[] = [], cells: Point[] | null = null, q: Angles = { ...START }, won = false, stop = () => {};
  const m = mat('space', () => show());
  $('w-links').innerHTML = [0, 1, 2].map((i) => `<label>Link ${i + 1}<span id="w-v${i}"></span><input type="range" id="w-${i}" min="4" max="20" aria-label="Length of link ${i + 1}"></label>`).join('');
  const at = (i: number) => $<HTMLInputElement>(`w-${i}`);
  function show() {
    const { g, X, Y, s } = m;
    paper(m);
    if (cells) { g.fillStyle = '#3b82f633'; for (const p of cells) g.fillRect(X(p.x - 0.5), Y(p.y + 0.5), s + 0.5, s + 0.5); }
    g.fillStyle = '#2563ebb0';
    for (const p of dots) g.fillRect(X(p.x) - 1.2, Y(p.y) - 1.2, 2.4, 2.4);
    let hits = 0;
    for (const p of STARS) { const ok = !!ikAny(p, 'left', l); hits += Number(ok); spot(m, p, ok ? '#10b981' : '#f59e0b', 1.1, ok ? '✓' : '⭐'); }
    robot(m, q, { links: l });
    const total = reach(l);
    l.forEach((v, i) => { at(i).value = String(v); $(`w-v${i}`).textContent = `${v} cm`; });
    $('w-read').textContent = `Furthest: ${total} cm${cells ? ` · reaches ${Math.round((cells.length / (2 * MAT.x * MAT.y)) * 100)}% of the mat` : ''}`;
    const all = hits === STARS.length && total <= MOST;
    $('w-goal').innerHTML = all ? '🎉 <b>All four stars with one arm!</b> Real designers balance lengths in the same way.'
      : `🎯 Challenge: change the links so the pen can reach <b>all four stars</b>. The links may be <b>${MOST} cm</b> long together at most. Now: ${hits} of 4${total > MOST ? `, but ${total - MOST} cm too long` : ''}.`;
    if (all && !won) { won = true; confetti(); }
  }
  const area = () => {
    const out: Point[] = [];
    for (let x = -MAT.x + 0.5; x < MAT.x; x++) for (let y = 0.5; y < MAT.y; y++) if (ikAny({ x, y }, 'left', l)) out.push({ x, y });
    return out;
  };
  [0, 1, 2].forEach((i) => (at(i).oninput = () => { stop(); l[i] = Number(at(i).value); dots = []; if (cells) cells = area(); show(); }));
  $('w-dots').onclick = () => {
    stop();
    const start = dots.length;
    stop = play(still ? 1 : 2500, (s) => {
      while (dots.length < start + 1500 * s) {
        q = Object.fromEntries(JOINTS.map((j) => [j, LIMITS[j][0] + Math.random() * (LIMITS[j][1] - LIMITS[j][0])])) as Angles;
        if (clash(q, l)) continue;
        dots.push(fk(q, l));
      }
      show();
    });
  };
  $('w-area').onclick = () => { cells = cells ? null : area(); $('w-area').classList.toggle('on', !!cells); show(); };
  $('w-reset').onclick = () => { stop(); l.splice(0, 3, ...LINKS); dots = []; q = { ...START }; if (cells) cells = area(); show(); };
}

// ---- stage 5: drag the pen, the robot finds the angles ----------------------------------------------
{
  let to: Point = { x: 10, y: 18 }, bend: Bend = 'left', q = ik(to, bend)!, coins: { p: Point; got: boolean }[] = [{ x: 18, y: 8 }, { x: -14, y: 14 }, { x: -3, y: 6 }].map((p) => ({ p, got: false })), stop = () => {};
  const m = mat('ik', () => show());
  function show() {
    paper(m);
    for (const c of coins) spot(m, c.p, c.got ? '#10b981' : '#f59e0b', 1.2, c.got ? '✓' : '🪙');
    const near = ik(to, bend), other = ik(to, bend === 'left' ? 'right' : 'left');
    if (other && near) robot(m, other, { ghost: true });
    robot(m, q);
    if (!near && !other) spot(m, to, RED, 1, '✗ out of reach');
    const far = Math.hypot(to.x, to.y);
    $('i-read').textContent = near || other ? `pen (${cm(to.x)}, ${cm(to.y)}) → ${JOINTS.map((j) => `${INFO[j].name.toLowerCase()} ${deg(q[j])}`).join(', ')}` : `${far.toFixed(1)} cm from the base: ${far > reach() ? `the arm is only ${reach()} cm long` : 'too close, or behind the joint limits'}`;
    document.querySelectorAll<HTMLElement>('[data-bend]').forEach((b) => b.classList.toggle('on', b.dataset.bend === bend));
  }
  m.drag((p) => {
    stop();
    to = p;
    const r = ikAny(p, bend);
    if (r) { q = r; bend = bendOf(r); }
    for (const c of coins) if (r && !c.got && apart(c.p, p) < 1.2) {
      c.got = true;
      if (coins.every((x) => x.got)) { confetti(); $('i-goal').innerHTML = '🎉 <b>All three coins!</b> Every time you moved, the robot solved the triangle again.'; }
    }
    show();
  });
  planarUsb.addEventListener('change', () => { $('i-real').hidden = !planarUsb.robot; });
  $('i-go').onclick = async () => {
    const { robot: mine } = planarUsb, b = $<HTMLButtonElement>('i-go');
    if (!mine || b.disabled || !(await ask('🦺 The real robot is about to move', '<ul><li>🧹 Is the mat clear?</li><li>✋ Take your fingers off the robot.</li><li>⏹️ Stop with the red button or <b>Esc</b>.</li></ul>', 'Move it'))) return;
    stopRobot = new AbortController();
    b.disabled = true;
    $('halt').hidden = false;
    try { await mine.move(q, 2, false, stopRobot.signal); toast('🎯 There it is. Compare the pen with the mat!'); } catch (e) { toast(e instanceof Stopped ? '⏹️ Stopped.' : `⚠️ ${(e as Error).message}`, 6000); }
    $('halt').hidden = true;
    b.disabled = false;
  };
  document.querySelectorAll<HTMLElement>('[data-bend]').forEach((b) => (b.onclick = () => {
    const want = b.dataset.bend as Bend, r = ik(to, want), from = q;
    if (!r) return toast(ikAny(to, want) ? 'From here, the elbow can only bend the other way.' : 'That point is out of reach.');
    stop();
    bend = want;
    stop = play(still ? 1 : 900, (s) => { q = between(from, r, smooth(s)); show(); });
  }));
}

// ---- stage 6: joints or straight line? -------------------------------------------------------------------
{
  const ends: Point[] = [{ x: 18, y: 14 }, { x: -18, y: 14 }];
  let q = ikAny(ends[0], 'left')!, trail: Point[] = [], old: { joint: Point[]; line: Point[] } = { joint: [], line: [] }, stop = () => {};
  const m = mat('path', () => show());
  function show() {
    paper(m);
    line(m, old.joint, RED, 3, [7, 6]);
    line(m, old.line, GREEN, 3.5);
    line(m, trail, '#ff6a1c', 3.5);
    robot(m, q);
    ends.forEach((p, i) => spot(m, p, '#1f2638', 1, 'AB'[i]));
  }
  const pair = () => (['left', 'right'] as Bend[]).map((b) => ends.map((p) => ik(p, b))).find(([a, b]) => a && b) as [Angles, Angles] | undefined;
  const hint = 'Drag <b>A</b> and <b>B</b> where you like, then try both ways.';
  let hold = -1;
  m.cv.addEventListener('pointerdown', (e) => { const p = m.at(e); hold = ends.findIndex((x) => apart(x, p) < Math.max(2.5, 18 / m.s)); });
  m.drag((p) => {
    if (hold < 0) return;
    const was = ends[hold];
    ends[hold] = p;
    const r = pair();
    if (!r) { ends[hold] = was; return; }
    stop();
    q = r[0];
    trail = [];
    old = { joint: [], line: [] };
    $('l-say').innerHTML = hint;
    show();
  });
  const go = (kind: 'joint' | 'line') => {
    const r = pair()!, [a, b] = r, [A, B] = ends, bend = bendOf(Math.abs(a.elbow) > 1 ? a : b);
    const at = (s: number): Angles | null => {
      if (kind === 'joint') return between(a, b, s);
      const p = { x: A.x + (B.x - A.x) * s, y: A.y + (B.y - A.y) * s };
      return ik(p, bend);
    };
    stop();
    // The straight line may leave the workspace even if both ends are inside it.
    if (Array.from({ length: 101 }, (_, i) => at(i / 100)).some((x) => !x || !inside(x))) {
      $('l-say').innerHTML = '✗ <b>The straight line crosses a place the arm can’t reach</b> without flipping its elbow. The joint move still works. Try other points.';
      return;
    }
    trail = [];
    old = { ...old, [kind]: [] };
    stop = play(still ? 1 : 2200, (s) => {
      // fill in the points between two pictures, so the line is smooth
      const n = Math.round(smooth(s) * 120);
      while (trail.length <= n) trail.push(fk(at(trail.length / 120)!));
      q = at(smooth(s))!;
      show();
    }, () => {
      old = { ...old, [kind]: trail };
      trail = [];
      show();
      const D = apart(A, B) || 1, off = Math.max(...old[kind].map((p) => Math.abs((B.x - A.x) * (p.y - A.y) - (B.y - A.y) * (p.x - A.x)) / D));
      $('l-say').innerHTML = kind === 'joint' ? `<b style="color:${RED}">Joint move:</b> all joints turn evenly. The pen left the straight line by up to <b>${off.toFixed(1)} cm</b>.` : `<b style="color:${GREEN}">Straight line:</b> 120 small steps with IK for each. Off the line by <b>${off.toFixed(1)} cm</b>.`;
    });
  };
  $('l-joint').onclick = () => go('joint');
  $('l-line').onclick = () => go('line');
  $('l-say').innerHTML = hint;
}

levels(() => onLevel.forEach((f) => f()));
account();
