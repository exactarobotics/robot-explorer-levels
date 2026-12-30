// Arrow buttons (and keys) that move a gripper through space, like a game controller.
import { type Pose } from './arm.ts';
import { fk, ik, type Point } from './kin.ts';
import { hits } from './safe.ts';

const KEYS: Record<string, string> = { ArrowUp: 'x+', ArrowDown: 'x-', ArrowLeft: 'y+', ArrowRight: 'y-', w: 'z+', s: 'z-', o: 'g+', c: 'g-' };
const SPEED = 11; // cm per second
/** `get` is the pose now, `set` receives the new one and `view` is the picture of the robot. Returns a function that switches the buttons on or off. */
export function jog(host: HTMLElement, get: () => Pose, set: (q: Pose) => void, view: HTMLElement) {
  host.className = 'jog';
  const b = (go: string, text: string, label: string) => `<button data-go="${go}" aria-label="${label}">${text}</button>`;
  host.innerHTML = `<div class="cross">${b('x+', '▲', 'Forward')}${b('y+', '◀', 'Left')}${b('y-', '▶', 'Right')}${b('x-', '▼', 'Back')}</div><div class="two">${b('z+', '⤒ Up', 'Up')}${b('z-', '⤓ Down', 'Down')}</div><div class="two">${b('g+', '👐 Open', 'Open the fingers')}${b('g-', '🤏 Close', 'Close the fingers')}</div><small>Hold a button. Or use the keys: arrows, <b>W</b> up, <b>S</b> down, <b>O</b> open, <b>C</b> close.</small>`;
  const held = new Set<string>();
  let timer = 0, before = 0, want: Point | null = null, tilt = 75;
  function tick() {
    const now = performance.now(), d = Math.min(0.1, (now - before) / 1000) * SPEED, q = get();
    before = now;
    want ??= fk(q);
    const p = { ...want };
    for (const go of held) {
      const by = go[1] === '+' ? 1 : -1;
      if (go[0] === 'g') { set({ ...get(), gripper: Math.max(0, Math.min(100, get().gripper + by * d * 9)) }); continue; }
      p[go[0] as 'x' | 'y' | 'z'] += by * d;
    }
    p.z = Math.max(1.3, p.z);
    const a = Math.hypot(p.x, p.y) > 9 ? ik(p, 88) : null;
    if (a && Math.abs(a.tilt - tilt) < 60 && !hits({ ...q, ...a.q }, a.q)) {
      want = p; tilt = a.tilt; const next = { ...get(), ...glide(get(), a.q) };
      if ([...held].some((g) => g[0] !== 'g') && !hits(get(), next)) set(next);
    }
    if (!held.size) stop();
  }
  /** The first press turns the hand down: do that over a few steps, not in one jump. */
  const glide = (from: Pose, to: Partial<Pose>) => Object.fromEntries(Object.entries(to).map(([m, v]) => { const was = from[m as keyof Pose]; return [m, was + Math.max(-6, Math.min(6, v! - was))]; }));
  const start = (go: string) => { if (held.has(go) || host.dataset.off) return; held.add(go); host.querySelector(`[data-go="${go}"]`)!.classList.add('on'); if (!timer) { want = null; before = performance.now(); timer = window.setInterval(tick, 40); } };
  const end = (go: string) => { held.delete(go); host.querySelector(`[data-go="${go}"]`)!.classList.remove('on'); };
  function stop() { clearInterval(timer); timer = 0; }
  host.querySelectorAll<HTMLElement>('[data-go]').forEach((x) => {
    const go = x.dataset.go!;
    x.onpointerdown = (e) => { x.setPointerCapture(e.pointerId); start(go); };
    x.onpointerup = x.onpointercancel = () => end(go);
    x.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); start(go); } };
    x.onkeyup = (e) => { if (e.key === ' ' || e.key === 'Enter') end(go); };
    x.oncontextmenu = (e) => e.preventDefault();
  });
  const name = (e: KeyboardEvent) => KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  addEventListener('keydown', (e) => {
    const go = name(e), t = e.target as HTMLElement;
    if (!go || e.ctrlKey || e.metaKey || e.altKey || !host.offsetParent || host.dataset.off || t.closest?.('input, select, textarea, [contenteditable], dialog')) return;
    // the keys work only while the buttons or the picture are on screen, so arrows still scroll the rest of a page
    if (![host, view].some((x) => { const r = x.getBoundingClientRect(); return r.bottom > 80 && r.top < innerHeight - 40; })) return;
    e.preventDefault();
    start(go);
  });
  addEventListener('keyup', (e) => { const go = name(e); if (go) end(go); });
  addEventListener('blur', () => [...held].forEach(end));
  return (on: boolean) => {
    if (on) delete host.dataset.off; else { host.dataset.off = '1'; [...held].forEach(end); }
    host.querySelectorAll('button').forEach((x) => (x.disabled = !on));
  };
}
