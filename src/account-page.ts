// Sign in, sign up, and "My progress".
import { clearGuest, guest, user } from './account.ts';
import { $, account, ask, bar, barHtml, faces, news, progress, send, toast, type Saving } from './common.ts';
import { config } from './firebase.ts';
import { BASIC, MIDDLE } from './missions/index.ts';
import { STAGES } from './levels/names.ts';
import { MISSIONS as PLANAR } from './planar/missions/index.ts';
import { backTo, badges as finishedStages, stageLink, stagePart } from './path.ts';
import { keyOf, started, type Done, type Track } from './progress.ts';

type Row = { key: string; emoji: string; title: string; href: string };
const stages = (track: Track, page: string, all: [string, string][]): Row[] => all.map(([emoji, title], i) => ({ key: keyOf(track, i + 1), emoji, title, href: track === 'planar' ? `${page}#s${i + 1}` : stageLink(track, i + 1) }));
const missions = (track: Track, page: string, all: { n: number; emoji: string; title: string }[]): Row[] => all.map((m) => ({ key: keyOf(track, m.n), emoji: m.emoji, title: m.title, href: `${page}${track === 'planar' ? m.n : keyOf(track, m.n)}` }));
const ROBOTS: { robot: Track; stages: Row[]; missions: Row[]; end: string }[] = [
  { robot: 'planar', end: 'planar.html#cert', missions: missions('planar', 'planar-missions.html?m=', PLANAR),
    stages: stages('planar', 'planar.html', [['🦾', 'Meet the planar robot'], ['🗺️', 'Read the map'], ['🎯', 'Angles in, point out'], ['🟦', 'Where can it reach?'], ['📐', 'Point in, angles out'], ['✏️', 'Draw a straight line']]) },
  { robot: 'basic', end: './#cert', missions: missions('basic', 'missions.html?m=', BASIC), stages: stages('basic', './', STAGES.basic) },
  { robot: 'middle', end: 'intermediate.html#cert', missions: missions('middle', 'missions.html?m=', MIDDLE), stages: stages('middle', 'intermediate.html', STAGES.middle) },
];
/** The lesson that asked for an account. */
const next = backTo(new URLSearchParams(location.search).get('next'), location.href);
const cloud = () => import('./cloud.ts');
faces();

/** Firebase's error codes in plain words. */
function explain(e: unknown) {
  const code = String((e as { code?: string })?.code ?? '');
  const known: Record<string, string> = {
    'auth/invalid-credential': 'The email or the password is not right.',
    'auth/user-not-found': 'The email or the password is not right.',
    'auth/wrong-password': 'The email or the password is not right.',
    'auth/email-already-in-use': 'This email already has an account. Sign in instead, or choose “Forgot your password?”.',
    'auth/invalid-email': 'That email address doesn’t look right.',
    'auth/weak-password': 'Choose a stronger password, with at least 8 characters.',
    'auth/password-does-not-meet-requirements': 'Choose a stronger password, with at least 8 characters.',
    'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
    'auth/network-request-failed': 'No connection to the account service. Check the internet. A school network may be blocking it.',
    'auth/user-disabled': 'This account has been switched off. Ask your teacher.',
    unavailable: 'No connection to the account service. Check the internet.',
  };
  if (!known[code]) console.error(e);
  return known[code] ?? 'That didn’t work. Try again in a moment.';
}

// ---- the forms ------------------------------------------------------------------------
const FORMS = ['signin', 'signup', 'reset'] as const;
type Form = (typeof FORMS)[number];
function open(name: Form) {
  const from = document.querySelector<HTMLInputElement>('form:not([hidden]) input[type=email]')?.value;
  for (const f of FORMS) $(f).hidden = f !== name;
  document.querySelectorAll<HTMLElement>('.tabs button').forEach((b) => {
    b.classList.toggle('on', b.dataset.go === name);
    b.setAttribute('aria-pressed', String(b.dataset.go === name));
  });
  const mail = $(name).querySelector<HTMLInputElement>('input[type=email]')!;
  if (from) mail.value = from;
  $('pitchText').innerHTML = name === 'signup' ? 'Make a free account and I’ll <b>remember everything you do</b> here.' : next ? '<b>Sign in to start learning.</b> New here? Choose <b>Sign up</b>. It’s free, and it remembers everything you do.' : 'Sign in and go on <b>where you stopped</b>.';
  history.replaceState(null, '', `#${name}`);
}
function doors() {
  $('door').hidden = false;
  document.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => (b.onclick = () => open(b.dataset.go as Form)));
  document.querySelectorAll<HTMLElement>('.eye').forEach((b) => (b.onclick = () => {
    const box = b.previousElementSibling as HTMLInputElement, hide = box.type === 'text';
    box.type = hide ? 'password' : 'text';
    b.setAttribute('aria-label', hide ? 'Show the password' : 'Hide the password');
    b.classList.toggle('on', !hide);
  }));
  const g = guest(), count = (d: Done, one: string) => { const n = Object.keys(d).length; return n ? `${n} ${one}${n > 1 ? 's' : ''}` : ''; };
  if (started(g)) {
    document.querySelectorAll<HTMLElement>('.bring').forEach((el) => {
      el.hidden = false;
      el.querySelector('.what')!.textContent = [count(g.badges, 'badge'), count(g.stars, 'mission')].filter(Boolean).join(', ') || 'your programs';
    });
  }
  const value = (id: string) => $<HTMLInputElement>(id).value;
  const submit = (name: Form, job: () => Promise<void>) => {
    const f = $<HTMLFormElement>(name), wrong = f.querySelector<HTMLElement>('.wrong')!, button = f.querySelector<HTMLButtonElement>('.wide')!;
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (button.disabled) return;
      wrong.hidden = true;
      button.disabled = true;
      try {
        await job();
      } catch (err) {
        wrong.textContent = explain(err);
        wrong.hidden = false;
        button.disabled = false;
      }
    };
  };
  const stay = (f: Form) => $(f).querySelector<HTMLInputElement>('.stay')!.checked;
  const bring = (f: Form) => { const b = $(f).querySelector<HTMLElement>('.bring')!; return !b.hidden && b.querySelector('input')!.checked; };
  const inside = () => { history.replaceState(null, '', location.pathname + location.search); location.reload(); };
  submit('signin', async () => { await (await cloud()).signIn(value('in-email').trim(), value('in-pass'), stay('signin'), bring('signin')); inside(); });
  // it can't be changed later, so spaces or a single letter are not enough
  const who = $<HTMLInputElement>('up-name'), clean = (s: string) => s.trim().replace(/\s+/g, ' ');
  const check = () => who.setCustomValidity((clean(who.value).match(/\p{L}/gu) ?? []).length < 2 ? 'Write your full name, as it should be on your certificate.' : '');
  who.addEventListener('input', check);
  check();
  submit('signup', async () => { await (await cloud()).signUp(clean(value('up-name')), value('up-email').trim(), value('up-pass'), stay('signup'), bring('signup')); inside(); });
  submit('reset', async () => {
    await (await cloud()).resetPassword(value('re-email').trim()).catch((e) => { if (e?.code !== 'auth/user-not-found') throw e; });
    $('reset').querySelector<HTMLButtonElement>('.wide')!.disabled = false;
    open('signin');
    toast('📬 If that email has an account, a link is on its way. Look in the spam folder too.', 7000);
  });
  const want = location.hash.slice(1) as Form;
  open(FORMS.includes(want) ? want : 'signin');
}

// ---- my progress ---------------------------------------------------------------------------
const day = (v: true | number | undefined) => (typeof v === 'number' ? new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : v ? 'Done' : '');
function show() {
  $('hello').textContent = `Hi, ${progress.name || user!.name}!`;
  const { badges, stars } = progress, count = (d: Done, rows: Row[]) => rows.filter((r) => d[r.key]).length;
  /** How much of a row is done, and since when. */
  const part = (key: string, d: Done) => (d === badges && key[0] !== 'p' ? stagePart(progress, key[0] === 'b' ? 'basic' : 'middle', Number(key.slice(1))).percent : d[key] ? 100 : 0);
  const list = (d: Done, rows: Row[]) => rows.map((r) => { const p = part(r.key, d); return `<a href="${r.href}" class="${p === 100 ? 'done' : ''}"><span class="e">${r.emoji}</span><span class="t">${r.title}</span>${d === badges ? `<span class="mini" data-p="${p}">${barHtml(`Progress: ${r.title}`)}</span>` : ''}<span class="d">${p === 100 ? `✓ ${day(d[r.key])}` : p ? `${p} %` : 'Not yet'}</span></a>`; }).join('');
  const won = Object.fromEntries(ROBOTS.map((r) => [r.robot, finishedStages(progress, r.robot)]));
  for (const r of ROBOTS) {
    $(`stages-${r.robot}`).innerHTML = list(badges, r.stages);
    $(`missions-${r.robot}`).innerHTML = list(stars, r.missions);
    $(`n-${r.robot}`).textContent = `${won[r.robot]} of ${r.stages.length} stages finished · ${count(stars, r.missions)} of ${r.missions.length} missions`;
  }
  document.querySelectorAll<HTMLElement>('.mini').forEach((x) => bar(x.firstElementChild!, Number(x.dataset.p)));
  for (const [id, d, rows] of [['badges', badges, ROBOTS.flatMap((r) => r.stages)], ['stars', stars, ROBOTS.flatMap((r) => r.missions)]] as const) {
    const n = d === badges ? Object.values(won).reduce((a, b) => a + b, 0) : count(d, rows);
    $(`t-${id}`).textContent = `${n} of ${rows.length}`;
    $(`b-${id}`).style.width = `${(n / rows.length) * 100}%`;
  }
  // Up next: go on with the robot used last, then with the other one.
  const last = (r: (typeof ROBOTS)[0]) => Math.max(0, ...r.stages.map((x) => Number(badges[x.key] ?? 0)), ...r.missions.map((x) => Number(stars[x.key] ?? 0)));
  const order = [...ROBOTS].sort((a, b) => last(b) - last(a));
  const todo = order.flatMap((r) => (r.robot === 'planar' ? [...r.stages.filter((x) => !badges[x.key]), ...r.missions.filter((x) => !stars[x.key])]
    : r.stages.filter((x) => part(x.key, badges) < 100)))[0];
  $('next').textContent = todo ? `${todo.emoji} ${todo.title}` : 'You finished everything! 🎉';
  $<HTMLAnchorElement>('nextGo').href = todo ? todo.href : order[0].end;
  $('nextGo').textContent = todo ? 'Go on →' : '🏆 Your certificate';
}
function mine() {
  $('mine').hidden = false;
  show();
  news.addEventListener('progress', show);
  news.addEventListener('saving', (e) => {
    const s = (e as CustomEvent<Saving>).detail;
    $('saving').textContent = { saved: '✅ Saved in your account', saving: '⏳ Checking…', waiting: '⚠️ Can’t reach your account. Your progress is safe on this computer.' }[s];
  });
  let mail = '';
  cloud().then((c) => c.email()).then((m) => { mail = m; $('mail').textContent = m; }, () => undefined);
  $('out').onclick = async () => {
    if (!(await send()) && !(await ask('Some progress is not saved yet', '<p>Your account can’t be reached right now. If you sign out, what you did since the last save is lost.</p>', 'Sign out anyway', 'Stay signed in'))) return;
    await (await cloud()).leaveAccount().then(() => location.reload(), (e) => toast(`⚠️ ${explain(e)}`, 6000));
  };
  $('newpass').onclick = async () => {
    if (!mail || !(await ask('Change your password?', '<p>We’ll send you an email with a link to choose a new one.</p>', 'Send the link'))) return;
    await (await cloud()).resetPassword(mail).then(() => toast('📬 The link is on its way. Look in the spam folder too.', 6000), (e) => toast(`⚠️ ${explain(e)}`, 6000));
  };
  $('del').onclick = async () => {
    const body = '<p>Your badges, missions, programs and email are removed for good, on every Robot Explorer site. This can’t be undone.</p><p><label>Your password<br><input type="password" id="del-pass" autocomplete="current-password"></label></p>';
    let password = '';
    const typed = (e: Event) => { const t = e.target as HTMLInputElement; if (t.id === 'del-pass') password = t.value; };
    addEventListener('input', typed);
    const yes = await ask('Delete your account?', body, 'Delete for ever', 'Keep it');
    removeEventListener('input', typed);
    if (!yes) return;
    await (await cloud()).deleteAccount(password).then(() => { clearGuest(); location.reload(); }, (e) => toast(`⚠️ ${(e as { code?: string }).code === 'auth/missing-password' ? 'Type your password to delete the account.' : explain(e)}`, 6000));
  };
  account();
}

if (!config) $('off').hidden = false;
else {
  $('privacy').hidden = false;
  if (user && next) location.replace(next);
  else if (user) mine();
  else doors();
}
