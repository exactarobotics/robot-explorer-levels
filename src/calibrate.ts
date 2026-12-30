// The calibration page: connect, middle pose, move every joint, try it.
// The motors are off the whole time, so this page never moves the arm.
import { MOTORS, MOTOR_INFO, poseOf, type Motor, type Pose } from './arm.ts';
import { $, account, ask, choosePort, confetti, faces, levels, still, toast } from './common.ts';
import { explain, leaderUsb, remember, setExtraDepth, usb } from './robot.ts';
import { arm3d } from './scene/scene.ts';
import { Bus, serialTransport } from './usb/bus.ts';
import { aside, degrees, finish, grow, isCalibrated, lerobotFile, lopsided, MIDDLE, readAll, readSettings, reset, restore, setMiddle, short, swept, unmoved, usual, type Kind, type Ranges, type Settings, type Steps } from './usb/calibrate.ts';
import { WebArm } from './usb/robot.ts';

type Phase = 'start' | 'middle' | 'sweep' | 'done';
const ORDER: Phase[] = ['start', 'middle', 'sweep', 'done'];
let phase: Phase = 'start';
let kind: Kind = 'follower';
let bus: Bus | null = null;
let plug: SerialPort | null = null;
let before: Settings | null = null; // what was in the motors, until the new calibration is saved
let offsets: Steps | null = null;
let ranges: Ranges | null = null;
let arm: WebArm | null = null;
let busy = false;

faces();
levels(() => {});
account();
const scene = arm3d($('view'));
const show = (q: Pose) => scene.send({ type: 'pose', role: kind, q });
const caption = (t: string) => { if ($('caption').textContent !== t) $('caption').textContent = t; };

// ---- what the page looks like in each step -------------------------------------
function go(p: Phase) {
  phase = p;
  const at = ORDER.indexOf(p);
  document.querySelectorAll<HTMLElement>('#steps .node').forEach((n, i) => {
    n.classList.toggle('done', i < at || p === 'done');
    n.classList.toggle('now', i === at);
    if (i === at) n.setAttribute('aria-current', 'step');
    else n.removeAttribute('aria-current');
  });
  for (const x of ORDER) $(`p-${x}`).hidden = x !== p;
  paint();
}
function paint() {
  document.querySelectorAll('.kind').forEach((el) => (el.textContent = kind));
  document.querySelectorAll('.otherkind').forEach((el) => (el.textContent = kind === 'follower' ? 'leader' : 'follower'));
  document.querySelectorAll<HTMLButtonElement>('#which button').forEach((b) => {
    b.classList.toggle('on', b.dataset.kind === kind);
    b.setAttribute('aria-pressed', String(b.dataset.kind === kind));
    b.disabled = busy;
  });
  document.querySelectorAll<HTMLButtonElement>('.steps-card .act').forEach((b) => (b.disabled = busy));
  $('nomove').hidden = kind === 'leader';
  if (phase === 'sweep') bars();
}
function problem(e: unknown) {
  $('problem').hidden = !e;
  $('problem').textContent = e ? (typeof e === 'string' ? e : explain(e)) : '';
}
/** One thing at a time, with the buttons resting while it runs. */
async function doing(job: () => Promise<void>) {
  if (busy) return;
  busy = true;
  problem(null);
  paint();
  try {
    await job();
  } catch (e) {
    if (bus || phase === 'start') problem(e); // a pulled cable has already explained itself
  } finally {
    busy = false;
    paint();
  }
}

// ---- the joints' bars -------------------------------------------------------------
const rows = Object.fromEntries(MOTORS.map((m) => {
  const row = document.createElement('div');
  row.className = 'jrow';
  row.innerHTML = `<span class="jn">${MOTOR_INFO[m].emoji} ${MOTOR_INFO[m].name}</span><span class="track"><i class="fill"></i><i class="needle"></i></span><span class="jd"></span>`;
  $('joints').append(row);
  return [m, row];
})) as unknown as Record<Motor, HTMLElement>;

function bars() {
  if (!ranges) return;
  const small = short(ranges, kind), none = unmoved(ranges);
  for (const m of MOTORS) {
    const r = ranges[m], row = rows[m];
    const pct = (v: number) => `${(v / 4095) * 100}%`;
    row.querySelector<HTMLElement>('.fill')!.style.cssText = `left:${pct(r.min)};width:${pct(r.max - r.min)}`;
    row.querySelector<HTMLElement>('.needle')!.style.left = pct(r.now);
    const ok = !small.includes(m);
    row.classList.toggle('ok', ok);
    row.querySelector('.jd')!.textContent = `${ok ? '✓ ' : ''}${Math.round(swept(ranges, m))}° of about ${usual(m, kind)}°`;
  }
  const next = small[0];
  $<HTMLButtonElement>('save').disabled = busy || none.length > 0;
  const text = next ? `Next: ${MOTOR_INFO[next].emoji} ${MOTOR_INFO[next].name}. Move it gently to one end, then to the other.${next === 'shoulder_lift' ? ' Keep the elbow folded, so the gripper stays off the table.' : ''}` : '🎉 Every joint has moved far enough. Save it!';
  if ($('left').textContent !== text) $('left').textContent = text;
}

// ---- the 3D arm: shows what to do, then follows the real arm -------------------------
const MID = poseOf((m) => (m === 'gripper' ? 50 : 0));
const demoed: Motor[] = [...MOTORS];
setInterval(() => {
  if (document.hidden) return;
  if (phase === 'middle' || (phase === 'start' && still)) {
    show(MID);
    caption(phase === 'middle' ? '📐 Make your arm look like this' : '📐 The middle pose');
  } else if (phase === 'start') {
    // the middle pose for 2 s, then one joint after the other from end to end
    const t = (performance.now() / 1000) % (2 + demoed.length * 2.4);
    const i = Math.floor((t - 2) / 2.4);
    if (t < 2) { show(MID); caption('📐 First: the middle pose'); return; }
    const m = demoed[i], s = Math.sin((((t - 2) % 2.4) / 2.4) * 2 * Math.PI);
    // stay above the table: the shoulder and elbow swing less in the picture than on the arm
    const far = m === 'gripper' ? 50 : m === 'shoulder_lift' || m === 'elbow_flex' ? 40 : MOTOR_INFO[m].range[1] * 0.8;
    show({ ...MID, [m]: MID[m] + s * far });
    caption(`↔️ Then: ${MOTOR_INFO[m].name.toLowerCase()}, end to end`);
  }
}, 33);

const rest = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function watchSweep() {
  const mine = bus!;
  caption('🔌 This is your arm, live');
  try {
    while (phase === 'sweep' && bus === mine) {
      if (!busy) {
        const now = await readAll(mine);
        if (phase !== 'sweep' || bus !== mine || busy) continue;
        ranges = grow(ranges, now);
        bars();
        show(poseOf((m) => {
          const d = degrees(now[m] - MIDDLE);
          return m === 'gripper' ? Math.max(0, Math.min(100, 50 + (d / usual(m, kind)) * 100)) : d;
        }));
      }
      await rest(25);
    }
  } catch (e) {
    if (bus !== mine) return;
    problem(e);
    ranges = null;
    go('middle');
  }
}
async function watchDone() {
  const mine = arm!;
  caption('🔌 This is your arm, live');
  while (phase === 'done' && arm === mine) {
    const q = await mine.positions().catch(() => null);
    if (q && arm === mine) show(q);
    await rest(q ? 25 : 500);
  }
}

// ---- the steps ------------------------------------------------------------------------
async function letGo() {
  const b = bus;
  bus = null;
  arm = null;
  before = null;
  ranges = null;
  await b?.close().catch(() => undefined);
}

$('connect').onclick = () => doing(async () => {
  if (!usb.supported) {
    await ask('Use Chrome or Edge on a computer', '<p>Only these browsers can talk to the arm over USB. Open this page there, with the arm plugged in.</p>', 'OK', 'Close');
    return;
  }
  const port = await choosePort(kind);
  if (!port) return;
  let b: Bus | null = null;
  try {
    b = new Bus(await serialTransport(port));
    await WebArm.check(b, `${kind} arm`);
    const old = await readSettings(b);
    const had = isCalibrated(old);
    const yes = await ask('✋ Hold the arm first', `<p>The motors are about to let go, and a raised arm will drop. Hold it with one hand, then continue.</p>${had ? '<p>This arm <b>already has a calibration</b>. The new one replaces it when you save. If you cancel, the old one is put back.</p>' : ''}`, 'I’m holding it', 'Cancel');
    if (!yes) { await b.close(); return; }
    const mine = b;
    mine.closedBy(() => {
      if (bus !== mine) return;
      const saved = phase === 'done';
      letGo();
      go('start');
      problem(saved ? 'The arm was unplugged. Its calibration is saved.' : 'The USB cable came out or the arm lost power before the calibration was saved. Connect again and start over.');
    });
    bus = b;
    plug = port;
    before = old;
    await reset(b);
    go('middle');
  } catch (e) {
    const mine = bus === b;
    if (mine && b && before) await restore(b, before).catch(() => undefined);
    if (mine) await letGo();
    else await b?.close().catch(() => undefined);
    problem(e);
  }
});

$('setmid').onclick = () => doing(async () => {
  offsets = await setMiddle(bus!);
  ranges = null;
  go('sweep');
  setTimeout(watchSweep);
});

$('again').onclick = () => { if (!busy) { ranges = null; problem(null); go('middle'); } };

$('save').onclick = () => doing(async () => {
  const r = ranges!;
  const small = short(r, kind), off = lopsided(r).filter((m) => !small.includes(m)), name = (m: Motor) => `${MOTOR_INFO[m].emoji} ${MOTOR_INFO[m].name}`;
  if (small.length) {
    const list = small.map((m) => `<li>${name(m)}: ${Math.round(swept(r, m))}° of about ${usual(m, kind)}°</li>`).join('');
    if (!(await ask('Did these reach both ends?', `<ul>${list}</ul><p>They moved less than usual. If an end is missing, <b>every angle of that joint is wrong</b>, and the arm can stop too early or hit the table.</p><p>Is something in the way, like the table or a camera? Move it aside first.</p>`, 'Save anyway', 'Keep moving them'))) return;
  }
  if (off.length) {
    const list = off.map((m) => `<li>${name(m)}: ${Math.round(aside(r, m))}° away from its middle</li>`).join('');
    if (!(await ask('Was the middle pose right?', `<ul>${list}</ul><p>Your middle pose is not halfway between the two ends. Move these joints to <b>both</b> ends again. If that doesn’t help, press “Set the middle again”.</p>`, 'Save anyway', 'Check again'))) return;
  }
  await finish(bus!, r);
  arm = await WebArm.open(bus!, `${kind} arm`);
  await remember((kind === 'leader' ? leaderUsb : usb).who, arm, plug!); // the missions find it by themselves
  before = null;
  matched(false);
  if (kind === 'follower') setExtraDepth(null); // a fresh calibration starts with the usual table limit
  go('done');
  confetti();
  toast(`🎉 The ${kind} arm is calibrated!`);
  setTimeout(watchDone);
});

document.querySelectorAll<HTMLElement>('.cancel').forEach((b) => (b.onclick = () => doing(async () => {
  const old = before!, had = isCalibrated(old);
  await restore(bus!, old);
  await letGo();
  go('start');
  toast(had ? 'Cancelled. The old calibration is back.' : 'Cancelled. The arm is not calibrated yet.');
})));

/** After saving: the last check is a person's, who can see both the arm and the picture. */
function matched(yes: boolean) {
  $('match').hidden = yes;
  $('afterMatch').hidden = !yes;
}
$('same').onclick = () => { matched(true); toast('👍 Great! The picture and your arm agree.'); };
$('differs').onclick = () => doing(async () => {
  const b = bus!;
  arm = null; // stops the live picture
  before = await readSettings(b);
  ranges = null;
  try {
    await reset(b);
  } catch (e) {
    await restore(b, before).catch(() => undefined);
    await letGo();
    go('start');
    throw e;
  }
  go('middle');
  toast('📐 Look closely at the shoulder and the elbow this time.', 5000);
});

$('other').onclick = () => doing(async () => {
  await letGo();
  pick(kind === 'follower' ? 'leader' : 'follower');
  go('start');
});

function pick(k: Kind) {
  kind = k;
  scene.send({ type: 'only', role: k });
  paint();
}
document.querySelectorAll<HTMLElement>('#which button').forEach((b) => (b.onclick = () => pick(b.dataset.kind as Kind)));

$('file').onclick = () => {
  const url = URL.createObjectURL(new Blob([lerobotFile(offsets!, ranges!)], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: `my_${kind}_arm.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// Leaving halfway would leave the motors without a calibration.
addEventListener('beforeunload', (e) => { if (before) e.preventDefault(); });

go('start');
