// What a student has done, and how two copies of it (this computer and the
// account) become one. No browser or Firebase code here, so it is easy to test.
export type Level = 1 | 2 | 3;
/** When each one was earned (milliseconds), or `true` if it was before the site kept dates. */
export type Done = Record<string, true | number>;
export interface Progress { level: Level; badges: Done; stars: Done; /** Videos ("b1v") and theory ("b1t") finished, see path.ts. */ steps: Done; name: string; code: Record<string, string> }

/** One account keeps everything: "b1", "b2"… for the arm's Basic level, "i1"… for Intermediate and "p1"… for the planar robot. */
export type Track = 'basic' | 'middle' | 'planar';
const LETTER: Record<Track, string> = { basic: 'b', middle: 'i', planar: 'p' };
export const keyOf = (track: Track, n: number) => `${LETTER[track]}${n}`;
export const mine = (d: Record<string, unknown>, track: Track) => Object.keys(d).filter((k) => k.startsWith(LETTER[track])).length;

export const empty = (): Progress => ({ level: 2, badges: {}, stars: {}, steps: {}, name: '', code: {} });
export const copy = (p: Progress): Progress => JSON.parse(JSON.stringify(p));
/** Fills in whatever is missing or of the wrong kind. */
export function tidy(p: unknown): Progress {
  const o = (p ?? {}) as Partial<Progress>, map = <T>(v: T | undefined) => (v && typeof v === 'object' ? v : {}) as T;
  return { level: [1, 2, 3].includes(o.level!) ? o.level! : 2, badges: map(o.badges), stars: map(o.stars), steps: map(o.steps), name: typeof o.name === 'string' ? o.name : '', code: map(o.code) };
}
export const started = (p: Progress) => Object.keys(p.badges).length + Object.keys(p.stars).length + Object.keys(p.steps).length + Object.keys(p.code).length > 0;

/** Everything done in either copy, with the earliest date. */
export function both(a: Done, b: Done): Done {
  const out: Done = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = typeof v === 'number' && typeof out[k] === 'number' ? Math.min(v, out[k]) : typeof v === 'number' ? v : out[k] ?? v;
  return out;
}

/** `base` is what both sides last agreed on: whichever side changed something since then wins. */
export function merge(base: Progress, here: Progress, there: Progress): Progress {
  const pick = <T>(b: T, h: T, t: T) => (h !== b ? h : t);
  const code: Record<string, string> = {};
  for (const k of new Set([...Object.keys(here.code), ...Object.keys(there.code)])) {
    const v = pick(base.code[k], here.code[k], there.code[k]);
    if (v !== undefined) code[k] = v;
  }
  return { level: pick(base.level, here.level, there.level), name: pick(base.name, here.name, there.name), badges: both(there.badges, here.badges), stars: both(there.stars, here.stars), steps: both(there.steps, here.steps), code };
}

/** What to change to turn `from` into `to`: a path and its new value (undefined: remove it). */
export function changes(from: Progress, to: Progress): [string[], unknown][] {
  const out: [string[], unknown][] = [];
  for (const f of ['level', 'name'] as const) if (from[f] !== to[f]) out.push([[f], to[f]]);
  for (const f of ['badges', 'stars', 'steps', 'code'] as const) {
    for (const k of new Set([...Object.keys(from[f]), ...Object.keys(to[f])])) if (from[f][k] !== to[f][k]) out.push([[f, k], to[f][k]]);
  }
  return out;
}

/** This site's progress out of a student's document. A student of the first site starts with their planar robot progress. */
export function fromStudent(d: Record<string, any>): Progress {
  let p: Progress;
  try { p = tidy(JSON.parse(d.code.levels)); } catch {
    const old = tidy(d), planar = <T>(m: Record<string, T>) => Object.fromEntries(Object.entries(m).filter(([k]) => /^p\d+$/.test(k)));
    p = { ...old, badges: planar(old.badges), stars: planar(old.stars), code: planar(old.code) };
  }
  // the name can still be changed on the first site: here it stays as it was registered
  return { ...p, name: p.name || (typeof d.name === 'string' ? d.name : '') };
}
