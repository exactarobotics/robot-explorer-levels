// The certificate to print: certificate.html?level=basic, middle or planar.
// It is one drawing in millimetres (A4 landscape, 297 × 210), so it prints
// sharp and looks the same on every screen. Only a finished level has one.
import { studyNeedsAccount, user } from './account.ts';
import { $, account, news, progress } from './common.ts';
import { finished, home, type Certified } from './path.ts';

// ⭐ YOUR LOGO GOES HERE. Put the file in the folder public/ and its name between
// the quotes, for example 'exacta-logo.svg' or 'exacta-logo.png' (without a
// background). Until then the certificate shows the company's name in letters.
const LOGO = '';

studyNeedsAccount();
account();

const asked = new URLSearchParams(location.search).get('level');
const level: Certified = asked === 'middle' || asked === 'planar' ? asked : 'basic';
const LEVEL: Record<Certified, { name: string; done: string; topics: string[]; facts: [string, string][]; back: string }> = {
  basic: { name: 'Basic Level', done: 'all six stages of', back: `${home('basic')}#cert`, topics: ['Joints  ·  Reaching  ·  Teaching  ·  Paths  ·  Pick and place  ·  Teleoperation'], facts: [['6', 'stages'], ['6', 'quizzes passed'], ['6', 'robot missions']] },
  middle: { name: 'Intermediate Level', done: 'all twelve stages of', back: `${home('middle')}#cert`, topics: ['Degrees of freedom  ·  Forward and inverse kinematics  ·  Pick and place  ·  Speed', 'Smooth motion  ·  Feedback  ·  ROS 2  ·  Cameras  ·  Computer vision  ·  Imitation learning'], facts: [['12', 'stages'], ['12', 'quizzes passed'], ['11', 'robot missions']] },
  planar: { name: 'Planar Robot', done: 'all six stages of', back: 'planar.html#cert', topics: ['Joints  ·  Coordinates  ·  Forward kinematics  ·  Workspace  ·  Inverse kinematics  ·  Paths'], facts: [['6', 'stages'], ['6', 'quizzes passed'], ['3', 'joints explored']] },
};

const NAVY = '#17213b', GOLD = 'url(#gold)', f = (v: number) => v.toFixed(2);
const polar = (x: number, y: number, r: number, deg: number) => { const a = (deg * Math.PI) / 180; return [f(x + r * Math.cos(a)), f(y - r * Math.sin(a))]; };

/** A corner like the scale printed around the robot: a navy quarter, gold rings and degrees. `from` is its first angle. */
function corner(x: number, y: number, r: number, from: number) {
  const arc = (q: number, look: string) => { const [a, b] = polar(x, y, q, from), [c, d] = polar(x, y, q, from + 90); return `<path d="M${a} ${b}A${q} ${q} 0 0 0 ${c} ${d}" fill="none" ${look}/>`; };
  let marks = '';
  for (let k = 3; k < 90; k += 3) {
    const big = k % 15 === 0, [a, b] = polar(x, y, r - 1.6, from + k), [c, d] = polar(x, y, r - (big ? 5 : 3.2), from + k);
    marks += `<path d="M${a} ${b}L${c} ${d}" stroke="#e9c46a" stroke-width="${big ? 0.45 : 0.22}"/>`;
    if (big && !(r > 50 && k === 45)) { const [s, t] = polar(x, y, r - 8, from + k); marks += `<text x="${s}" y="${t}" font-size="2.6" font-weight="700" fill="#e9c46a" text-anchor="middle" dominant-baseline="central">${k}°</text>`; }
  }
  const [a, b] = polar(x, y, r, from), [c, d] = polar(x, y, r, from + 90), [p, q] = polar(x, y, r - 22, from), [s, t] = polar(x, y, r - 22, from + 90);
  return `<g><path d="M${x} ${y}L${a} ${b}A${r} ${r} 0 0 0 ${c} ${d}Z" fill="url(#navy)"/>
  <path d="M${x} ${y}L${p} ${q}A${r - 22} ${r - 22} 0 0 0 ${s} ${t}Z" fill="url(#hub)"/>${arc(r - 22, `stroke="${GOLD}" stroke-width="1.5"`)}
  ${arc(r, `stroke="${GOLD}" stroke-width="2.4"`)}${arc(r + 3, 'stroke="#c08a2b" stroke-width=".35"')}${marks}</g>`;
}
/** The faint scale behind the robot. */
function scale(x: number, y: number) {
  let out = '';
  for (let r = 34; r <= 82; r += 16) out += `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  for (let a = 0; a < 180; a += 15) { const [p, q] = polar(x, y, 34, a), [s, t] = polar(x, y, 82, a); out += `<path d="M${p} ${q}L${s} ${t}"/>`; }
  return `<g fill="none" stroke="#c9973f" stroke-width=".25" opacity=".42" clip-path="url(#inside)">${out}</g>`;
}
/** The planar robot from above: grey-blue body, dark caps, coloured joints. */
function planarRobot() {
  const o = [46, 158], e = [62, 116], w = [86, 95], t = [104, 81], bar = (a: number[], b: number[], k: number, c: string) => `<path d="M${a}L${b}" stroke="${c}" stroke-width="${k}" stroke-linecap="round"/>`;
  const dot = (p: number[], c: string) => `<circle cx="${p[0]}" cy="${p[1]}" r="2.7" fill="#fff"/><circle cx="${p[0]}" cy="${p[1]}" r="1.75" fill="${c}"/>`;
  return `<g filter="url(#soft)"><rect x="38.5" y="150" width="15" height="19" rx="4" fill="#232b3f"/>${bar(e, w, 13, '#9db0c8')}${bar(o, e, 12.4, '#c3cfdf')}</g>${bar(o, e, 9.4, '#262d3d')}${bar(w, t, 8.6, '#262d3d')}${dot(o, '#3b82f6')}${dot(e, '#0c9468')}${dot(w, '#8b5cf6')}<image href="medal.webp" x="88.5" y="78.5" width="31" height="49.8"/><circle cx="${t[0]}" cy="${t[1]}" r="2.4" fill="#ff6a1c" stroke="#fff" stroke-width=".8"/>`;
}
const brand = LOGO
  ? `<image href="${LOGO}" x="22" y="21" width="62" height="17" preserveAspectRatio="xMinYMid meet"/>`
  : `<g transform="translate(22 20.5) scale(.25)"><rect x="10" y="14" width="44" height="38" rx="14" fill="#ff6a1c"/><circle cx="25" cy="32" r="6" fill="#fff"/><circle cx="39" cy="32" r="6" fill="#fff"/><path d="M32 14V8" stroke="${NAVY}" stroke-width="3"/><circle cx="32" cy="7" r="5" fill="#1fa04a"/></g>
    <text x="39" y="29.6" font-size="7.4" font-weight="900" letter-spacing="1.1" fill="${NAVY}">EXACTA</text><text x="39.2" y="34.6" font-size="3.5" font-weight="700" letter-spacing="2.05" fill="#a86c14">ROBOTICS</text>`;

function draw(day: number) {
  const L = LEVEL[level], M = 202, serif = 'font-family="Cinzel, serif"', mid = 'text-anchor="middle"', low = L.topics.length > 1 ? 4 : 0;
  const date = new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  $('sheet').innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 297 210" role="img" aria-labelledby="says" font-family="'Inter Variable', sans-serif" fill="${NAVY}">
<title id="says"></title>
<defs>
  <linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="297" y2="210"><stop offset="0" stop-color="#9a6414"/><stop offset=".12" stop-color="#e2b04a"/><stop offset=".22" stop-color="#fbe6a2"/><stop offset=".36" stop-color="#c78d28"/><stop offset=".5" stop-color="#8f5c10"/><stop offset=".64" stop-color="#d9a53e"/><stop offset=".78" stop-color="#fbe6a2"/><stop offset=".9" stop-color="#cf9630"/><stop offset="1" stop-color="#8a5810"/></linearGradient>
  <linearGradient id="navy" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#26345a"/><stop offset="1" stop-color="#111a30"/></linearGradient>
  <linearGradient id="hub" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8a3c"/><stop offset="1" stop-color="#f05a0e"/></linearGradient>
  <radialGradient id="glow"><stop offset="0" stop-color="#ffe9b0" stop-opacity=".75"/><stop offset="1" stop-color="#ffe9b0" stop-opacity="0"/></radialGradient>
  <radialGradient id="under"><stop offset="0" stop-color="#050912" stop-opacity=".6"/><stop offset="1" stop-color="#050912" stop-opacity="0"/></radialGradient>
  <clipPath id="inside"><rect x="15" y="15" width="267" height="180"/></clipPath>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="1" stdDeviation="1.2" flood-color="#17213b" flood-opacity=".35"/></filter>
</defs>
<rect width="297" height="210" fill="#fffdf6"/>
<circle cx="70" cy="112" r="66" fill="url(#glow)" clip-path="url(#inside)"/>
${scale(46, 170)}
<g fill="none"><rect x="6.5" y="6.5" width="284" height="197" stroke="#c08a2b" stroke-width=".35"/><rect x="10" y="10" width="277" height="190" stroke="${GOLD}" stroke-width="2.6"/><rect x="14" y="14" width="269" height="182" stroke="#c08a2b" stroke-width=".35"/></g>
${[[10, 10], [287, 200]].map(([x, y]) => `<g><circle cx="${x}" cy="${y}" r="5" fill="${NAVY}" stroke="${GOLD}" stroke-width="1.3"/><circle cx="${x}" cy="${y}" r="1.7" fill="#ff6a1c"/></g>`).join('')}
${corner(297, 0, 46, 180)}${corner(0, 210, 62, 0)}
${brand}
${level === 'planar' ? planarRobot() : '<ellipse cx="47" cy="172" rx="29" ry="5" fill="url(#under)"/><image href="certificate-robot.webp" x="17" y="59.5" width="106.2" height="118"/>'}
<text x="${M}" y="51" ${mid} ${serif} font-size="16.6" font-weight="700" letter-spacing=".9">CERTIFICATE</text>
<text x="${M}" y="62.5" ${mid} ${serif} font-size="7.2" font-weight="600" letter-spacing="2" fill="#a86c14">OF COMPLETION</text>
<g stroke="${GOLD}" stroke-width=".6"><path d="M${M - 60} 60.01h11.5M${M + 48.5} 60.01h11.5"/></g>
<text x="${M}" y="76" ${mid} font-size="4.5">This certificate is proudly awarded to</text>
<text x="${M}" y="97.5" ${mid} id="who" font-family="'Great Vibes', 'Segoe Script', cursive" font-size="19"></text>
<path d="M${M - 55} 105.01h110" stroke="${GOLD}" stroke-width=".5"/><path d="M${M} 103.3l1.7 1.7l-1.7 1.7l-1.7 -1.7z" fill="#ff6a1c"/>
<text x="${M}" y="114.6" ${mid} font-size="4.5">for successfully completing ${L.done}</text>
<text x="${M}" y="125.6" ${mid} ${serif} font-size="9.4" font-weight="700" letter-spacing=".5">Robot Explorer</text>
<text x="${M}" y="133.4" ${mid} ${serif} font-size="5.8" font-weight="700" letter-spacing="1" fill="#a86c14">${L.name}</text>
${L.topics.map((t, i) => `<text x="${M}" y="${141 + i * 5}" ${mid} font-size="3.35" fill="#4b556c" xml:space="preserve">${t}</text>`).join('')}
${L.facts.map(([n, t], i) => `<g transform="translate(${M + (i - 1) * 40} ${155.5 + low})"><text ${mid} ${serif} font-size="10" font-weight="700" fill="#a86c14">${n}</text><text y="5.2" ${mid} font-size="3.3" font-weight="600">${t}</text></g>${i ? `<path d="M${M + (i - 1.5) * 40} ${148 + low}v13" stroke="#d8b368" stroke-width=".3"/>` : ''}`).join('')}
<text x="${M - 32}" y="180.5" ${mid} font-size="4.6" font-weight="600">${date}</text>
<g stroke="${NAVY}" stroke-width=".3"><path d="M${M - 58} 183h52M${M + 6} 183h52"/></g>
<text x="${M - 32}" y="188" ${mid} font-size="3.2" fill="#4b556c">Date of completion</text><text x="${M + 32}" y="188" ${mid} font-size="3.2" fill="#4b556c">Authorised signature, Exacta Robotics</text>
</svg>`;
  const who = document.getElementById('who') as unknown as SVGTextElement, name = progress.name || user?.name || 'Explorer';
  who.textContent = name;
  document.getElementById('says')!.textContent = `Certificate of completion: ${name}, Robot Explorer, ${L.name}, ${date}`;
  document.title = `Certificate ${name} · Robot Explorer ${L.name}`; // the name of the PDF file
  // a long name gets smaller letters
  const wide = who.getComputedTextLength();
  if (wide > 128) who.setAttribute('font-size', f((19 * 128) / wide));
}

let shown = false;
async function show() {
  const day = finished(progress, level);
  $<HTMLAnchorElement>('back').href = LEVEL[level].back;
  $('print').hidden = $('hint').hidden = day === null;
  if (day === null) {
    $('sheet').innerHTML = `<div class="notyet"><div style="font-size:54px">🔒</div><h1>Your certificate is waiting</h1><p>Finish ${LEVEL[level].done} Robot Explorer · ${LEVEL[level].name} first. Then you can print it here.</p><a href="${LEVEL[level].back.replace('#cert', '')}">🗺️ Go on learning</a></div>`;
    return;
  }
  // the letters have to be there before they are measured
  await Promise.all(['20px "Great Vibes"', '600 20px Cinzel', '700 20px Cinzel', '600 20px "Inter Variable"'].map((x) => document.fonts.load(x))).catch(() => undefined);
  draw(day);
  if (shown) return;
  shown = true;
  await Promise.all([...document.querySelectorAll('#sheet image')].map((x) => { const i = new Image(); i.src = x.getAttribute('href')!; return i.decode().catch(() => undefined); }));
  if (new URLSearchParams(location.search).has('print')) { history.replaceState(null, '', `?level=${level}`); setTimeout(() => print(), 300); }
}
$('print').onclick = () => print();
news.addEventListener('progress', show);
show();
