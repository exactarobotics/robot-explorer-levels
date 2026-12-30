// The way through a level: watch → learn → quick check → do it, for every stage.
// Nothing is locked. This only decides what is done, and how much, so it is easy to test.
import { STAGES } from './levels/names.ts';
import { PARAMS } from './missions/params.ts';
import { keyOf, type Progress } from './progress.ts';

export type Guide = 'basic' | 'middle';
export type Step = 'video' | 'theory' | 'quiz' | 'mission';
/** What students read on the steps. The names in the code and in links stay as they are. */
export const STEP: Record<Step, [string, string]> = { video: ['🎬', 'Watch'], theory: ['📖', 'Learn'], quiz: ['✏️', 'Quick check'], mission: ['🚀', 'Do it'] };
/** Half of the questions, right with the first answer, passes the quick check. */
export const PASS = 0.5;
export const needed = (questions: number) => Math.ceil(questions * PASS);
/** Parts of a video, from second to second. */
export type Range = [number, number];
/** The same parts in order, with the ones that touch joined. */
export function join(parts: Range[]): Range[] {
  const out: Range[] = [];
  for (const [a, b] of [...parts].sort((x, y) => x[0] - y[0])) {
    const last = out.at(-1);
    if (last && a <= last[1] + 0.5) last[1] = Math.max(last[1], b); else out.push([a, b]);
  }
  return out;
}
/** What of a video was never played. The first step is done when nothing is left; half a second at an edge doesn't matter. */
export function unseen(played: Range[], duration: number): Range[] {
  const out: Range[] = [];
  let at = 0;
  for (const [a, b] of [...join(played), [duration, duration] as Range]) { if (a - at > 0.5) out.push([at, a]); at = Math.max(at, b); }
  return out;
}

export const count = (t: Guide) => STAGES[t].length;
/** Stage 0 is "Start here". It has no quiz, and the last Intermediate stage has no mission. */
export const stepsOf = (t: Guide, n: number): Step[] => (n === 0 ? ['video', 'theory'] : PARAMS[keyOf(t, n)] ? ['video', 'theory', 'quiz', 'mission'] : ['video', 'theory', 'quiz']);
/** The names under which a finished video and theory are kept. */
export const stepKey = (t: Guide, n: number, s: 'video' | 'theory') => `${keyOf(t, n)}${s[0]}`;

/** Until then the steps opened one after the other: a passed quiz meant that video and theory were done too. That stays good. */
const FREE = Date.UTC(2026, 11, 30, 10, 30);
const early = (v: true | number | undefined) => v === true || (typeof v === 'number' && v < FREE);
export function done(p: Progress, t: Guide, n: number, s: Step): boolean {
  const key = keyOf(t, n);
  if (s === 'mission') return !!p.stars[key];
  if (s === 'quiz') return !!p.badges[key];
  if (p.steps[stepKey(t, n, s)] || early(p.badges[key])) return true;
  if (n === 0 && [p.badges, p.stars].some((d) => Object.entries(d).some(([k, v]) => k.startsWith(keyOf(t, 0)[0]) && early(v)))) return true;
  return s === 'video' && early(p.steps[stepKey(t, n, 'theory')]);
}
export const stageDone = (p: Progress, t: Guide, n: number) => stepsOf(t, n).every((s) => done(p, t, n, s));
export interface Part { done: number; total: number; percent: number }
const part = (done: number, total: number): Part => ({ done, total, percent: Math.floor((done / total) * 100) });
/** How much of a stage is done, in steps. */
export const stagePart = (p: Progress, t: Guide, n: number) => { const all = stepsOf(t, n); return part(all.filter((s) => done(p, t, n, s)).length, all.length); };
/** How many stages have this step, and in how many it is done. */
export const stepPart = (p: Progress, t: Guide, s: Step) => { const all = pages(t).filter((n) => stepsOf(t, n).includes(s)); return part(all.filter((n) => done(p, t, n, s)).length, all.length); };
/** All steps of all stages. */
export function levelPart(p: Progress, t: Certified): Part {
  if (t === 'planar') return part(SIX.filter((n) => p.badges[keyOf(t, n)]).length, 6);
  const all = pages(t).map((n) => stagePart(p, t, n));
  return part(all.reduce((s, x) => s + x.done, 0), all.reduce((s, x) => s + x.total, 0));
}
/** Badges: the numbered stages that are finished. */
export const badges = (p: Progress, t: Certified) => (t === 'planar' ? SIX.filter((n) => p.badges[keyOf(t, n)]) : pages(t).slice(1).filter((n) => stageDone(p, t, n))).length;
const pages = (t: Guide) => Array.from({ length: count(t) + 1 }, (_, n) => n), SIX = [1, 2, 3, 4, 5, 6];
/** The first thing left to do in a stage. */
export const nextStep = (p: Progress, t: Guide, n: number) => stepsOf(t, n).find((s) => !done(p, t, n, s)) ?? null;
/** The first stage that isn't finished. Null when the level is. */
export function nextStage(p: Progress, t: Guide) {
  for (let n = 0; n <= count(t); n++) if (!stageDone(p, t, n)) return n;
  return null;
}
export const home = (t: Guide) => (t === 'basic' ? './' : 'intermediate.html');
export const stageLink = (t: Guide, n: number, step?: Step) => `${home(t)}?stage=${n}${step ? `&step=${step}` : ''}`;

/** Where to go after signing in: only pages of this site, never an address somebody put in a link. */
export function backTo(next: string | null, here: string): string | null {
  if (!next || !URL.canParse(next, here)) return null;
  const to = new URL(next, here), folder = new URL('./', here);
  return to.origin === folder.origin && to.pathname.startsWith(folder.pathname) && !/\/account(\.html)?$/.test(to.pathname) ? to.href : null;
}

/** The certificates. The planar robot has no steps: its six quizzes finish it. */
export type Certified = Guide | 'planar';
/** When a level was finished, or null if something is still missing. */
export function finished(p: Progress, t: Certified): number | null {
  if (t === 'planar' ? SIX.some((n) => !p.badges[keyOf(t, n)]) : nextStage(p, t) !== null) return null;
  const own = (d: Progress['badges']) => Object.entries(d).filter(([k, v]) => k.startsWith(keyOf(t, 1)[0]) && typeof v === 'number').map(([, v]) => v as number);
  const days = t === 'planar' ? own(p.badges) : [...own(p.badges), ...own(p.stars), ...own(p.steps)];
  return days.length ? Math.max(...days) : Date.now(); // from before the site kept dates
}
