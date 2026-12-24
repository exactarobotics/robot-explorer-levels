// Canvas helpers for the experiments.
import { $ } from './common.ts';

export const FONT = '"Inter Variable", sans-serif';
/** A canvas as wide as its box, drawn in CSS pixels. Calls `changed` when the size changes. */
export function fit(id: string, changed: (w: number, h: number) => void = () => {}) {
  const cv = $<HTMLCanvasElement>(id), g = cv.getContext('2d')!, shape = cv.height / cv.width;
  const c = { cv, g, w: 0, h: 0, seen: false };
  const size = () => {
    const k = devicePixelRatio || 1;
    c.w = cv.clientWidth || 640;
    c.h = Math.max(c.w * shape, 170);
    cv.style.height = `${c.h}px`;
    cv.width = Math.round(c.w * k);
    cv.height = Math.round(c.h * k);
    g.setTransform(k, 0, 0, k, 0, 0);
    changed(c.w, c.h);
  };
  size();
  let was = c.w;
  new ResizeObserver(() => { if (cv.clientWidth && cv.clientWidth !== was) { was = cv.clientWidth; size(); } }).observe(cv);
  return c;
}
/** Runs `draw` every frame, only while the canvas is on screen. */
export function animate(c: ReturnType<typeof fit>, draw: (now: number) => void) {
  let on = false;
  const frame = (now: number) => { if (on) { draw(now); requestAnimationFrame(frame); } };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting === on) return;
    on = e.isIntersecting;
    if (on) requestAnimationFrame(frame);
  }).observe(c.cv);
}
export const pointer = (cv: HTMLCanvasElement, e: PointerEvent) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left - cv.clientLeft, e.clientY - r.top - cv.clientTop]; };
