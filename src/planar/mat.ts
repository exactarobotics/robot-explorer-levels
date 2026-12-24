// Draws the printed mat and the planar robot, seen from above. The base is at
// the bottom, as for someone sitting behind the robot, so the numbers on the
// real mat read the same way.
import { fit, FONT, pointer } from '../canvas.ts';
import { chain, LINKS, MAT, type Angles, type Links, type Point } from './kin.ts';

export type Mat = ReturnType<typeof mat>;
type G = CanvasRenderingContext2D;

/** A canvas that shows the mat. `draw` is called when its size changes. */
export function mat(id: string, draw: () => void) {
  const c = fit(id, () => requestAnimationFrame(draw));
  const s = () => Math.min((c.w - 40) / (2 * MAT.x), c.h / (MAT.y + 7.5));
  const X = (x: number) => c.w / 2 + x * s(), Y = (y: number) => c.h - 4.6 * s() - y * s();
  return {
    ...c, get w() { return c.w; }, get h() { return c.h; }, get s() { return s(); }, X, Y,
    /** Where on the mat a pointer is. */
    at(e: PointerEvent): Point { const [px, py] = pointer(c.cv, e); return { x: (px - c.w / 2) / s(), y: (c.h - 4.6 * s() - py) / s() }; },
    /** Calls `move` while the pointer is down. */
    drag(move: (p: Point) => void) {
      let on = false;
      c.cv.addEventListener('pointerdown', (e) => { on = true; c.cv.setPointerCapture(e.pointerId); move(this.at(e)); });
      c.cv.addEventListener('pointermove', (e) => { if (on) move(this.at(e)); });
      for (const t of ['pointerup', 'pointercancel']) c.cv.addEventListener(t, () => (on = false));
    },
  };
}

export function paper(m: Mat) {
  const { g, w, h, X, Y, s } = m;
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#fdfdfe';
  g.fillRect(0, 0, w, h);
  g.lineCap = 'butt';
  for (const strong of [false, true]) {
    g.strokeStyle = strong ? '#93a1b8' : '#dde4ee';
    g.lineWidth = strong ? 1.1 : 0.8;
    g.beginPath();
    for (let v = -MAT.x; v <= MAT.x; v++) if ((v % 5 === 0) === strong) { g.moveTo(X(v), Y(0)); g.lineTo(X(v), Y(MAT.y)); }
    for (let v = 0; v <= MAT.y; v++) if ((v % 5 === 0) === strong) { g.moveTo(X(-MAT.x), Y(v)); g.lineTo(X(MAT.x), Y(v)); }
    g.stroke();
  }
  const small = Math.max(9, Math.min(13, s * 1.25));
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${small}px ${FONT}`;
  for (let a = 15; a <= 165; a += 15) {
    const c = Math.cos((a * Math.PI) / 180), k = Math.sin((a * Math.PI) / 180), r = 27.5;
    g.strokeStyle = '#e8a79f'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(X(3 * c), Y(3 * k)); g.lineTo(X((r - 1.4) * c), Y((r - 1.4) * k)); g.stroke();
    g.fillStyle = '#fff'; g.strokeStyle = '#d9776b';
    g.beginPath(); g.arc(X(r * c), Y(r * k), small * 1.05, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#b3402f'; g.fillText(String(a), X(r * c), Y(r * k) + 0.5);
  }
  g.fillStyle = '#5b6478'; g.font = `600 ${small}px ${FONT}`;
  for (let v = -30; v <= 30; v += w < 420 ? 10 : 5) if (Math.abs(v) > 3) g.fillText(String(v), X(v), Y(-1.4));
  for (let v = 5; v <= 30; v += 5) { g.textAlign = 'left'; g.fillText(String(v), X(MAT.x) + 4, Y(v)); }
  g.textAlign = 'center';
}

const capsule = (g: G, a: Point, b: Point, width: number, color: string) => {
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round';
  g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
};
/** The robot: dark cap, grey-blue body, dark pen holder, like the real one. */
export function robot(m: Mat, q: Angles, { links = LINKS, ghost = false }: { links?: Links; ghost?: boolean } = {}) {
  const { g, X, Y, s } = m, [o, e, w, t] = chain(q, links).map((p) => ({ x: X(p.x), y: Y(p.y) }));
  g.save();
  if (ghost) g.globalAlpha = 0.22;
  else { g.shadowColor = '#1f263840'; g.shadowBlur = s * 0.8; g.shadowOffsetY = s * 0.35; }
  g.fillStyle = '#2a3142';
  g.beginPath(); g.roundRect(o.x - 2.1 * s, o.y - 1.6 * s, 4.2 * s, 5 * s, s); g.fill();
  capsule(g, e, w, 3.9 * s, '#9db0c8');
  capsule(g, o, e, 3.7 * s, '#c3cfdf');
  g.shadowColor = 'transparent';
  capsule(g, o, e, 2.9 * s, '#262d3d');
  capsule(g, w, t, 2.6 * s, '#262d3d');
  for (const [p, c] of [[o, '#3b82f6'], [e, '#0c9468'], [w, '#8b5cf6']] as const) {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y, 0.85 * s, 0, 7); g.fill();
    g.fillStyle = c; g.beginPath(); g.arc(p.x, p.y, 0.55 * s, 0, 7); g.fill();
  }
  g.fillStyle = '#ff6a1c'; g.strokeStyle = '#fff'; g.lineWidth = 0.25 * s;
  g.beginPath(); g.arc(t.x, t.y, 0.75 * s, 0, 7); g.fill(); g.stroke();
  g.restore();
}

export function line(m: Mat, points: Point[], color: string, width = 3, dash: number[] = []) {
  const { g, X, Y } = m;
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash(dash);
  g.beginPath();
  points.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y))));
  g.stroke(); g.setLineDash([]);
}
export function spot(m: Mat, p: Point, color: string, size = 1, text = '') {
  const { g, X, Y, s } = m;
  g.fillStyle = color; g.strokeStyle = '#fff'; g.lineWidth = 2;
  g.beginPath(); g.arc(X(p.x), Y(p.y), Math.max(3, size * s), 0, 7); g.fill(); g.stroke();
  if (text) label(m, p, text, color);
}
/** Writing beside a point, kept inside the picture. */
export function label(m: Mat, p: Point, text: string, color = '#1f2638') {
  const { g, X, Y, w, s } = m;
  g.font = `800 ${Math.max(12, Math.min(15, s * 1.5))}px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'center';
  const half = g.measureText(text).width / 2 + 6, x = Math.max(half, Math.min(w - half, X(p.x))), y = Math.max(12, Y(p.y) - 2 * s - 6);
  g.fillStyle = '#ffffffe0'; g.beginPath(); g.roundRect(x - half, y - 11, 2 * half, 22, 8); g.fill();
  g.fillStyle = color; g.fillText(text, x, y + 0.5);
}
