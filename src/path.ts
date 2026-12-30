// The way through a level: video → theory → quiz → mission, one stage after the
// other. Only decides what is done and what is open, so it is easy to test.
import { STAGES } from './levels/names.ts';
import { PARAMS } from './missions/params.ts';
import { keyOf, mine, type Progress } from './progress.ts';

export type Guide = 'basic' | 'middle';
export type Step = 'video' | 'theory' | 'quiz' | 'mission';
/** Half of the questions, right with the first answer, opens the mission. */
export const PASS = 0.5;
export const needed = (questions: number) => Math.ceil(questions * PASS);
/** So many seconds of a video open the theory. Skipping ahead doesn't count. */
export const WATCH = 30;
/** How many seconds are still to watch. A video shorter than that has to be played nearly to its end. */
export const toWatch = (played: number, duration: number) => Math.max(0, Math.min(WATCH, duration * 0.9) - played);

export const count = (t: Guide) => STAGES[t].length;
/** Stage 0 is "Start here". It has no quiz, and the last Intermediate stage has no mission. */
export const stepsOf = (t: Guide, n: number): Step[] => (n === 0 ? ['video', 'theory'] : PARAMS[keyOf(t, n)] ? ['video', 'theory', 'quiz', 'mission'] : ['video', 'theory', 'quiz']);
/** The names under which a finished video and theory are kept. */
export const stepKey = (t: Guide, n: number, s: 'video' | 'theory') => `${keyOf(t, n)}${s[0]}`;

/** A later step that is done counts for the ones before it: badges from before the site had steps stay good. */
export function done(p: Progress, t: Guide, n: number, s: Step): boolean {
  const key = keyOf(t, n);
  if (s === 'mission') return !!p.stars[key];
  if (s === 'quiz') return !!p.badges[key];
  if (p.badges[key] || p.steps[stepKey(t, n, 'theory')]) return true;
  if (n === 0 && mine(p.badges, t) + mine(p.stars, t) > 0) return true;
  return s === 'video' && !!p.steps[stepKey(t, n, 'video')];
}
export const stageDone = (p: Progress, t: Guide, n: number) => stepsOf(t, n).every((s) => done(p, t, n, s));
const begun = (p: Progress, t: Guide, n: number) => stepsOf(t, n).some((s) => done(p, t, n, s));
/** `all`: a teacher opened everything on this computer. */
export const stageOpen = (p: Progress, t: Guide, n: number, all = false) => all || n === 0 || begun(p, t, n) || stageDone(p, t, n - 1);
export function stepOpen(p: Progress, t: Guide, n: number, s: Step, all = false): boolean {
  if (all) return true;
  if (!stageOpen(p, t, n)) return false;
  const steps = stepsOf(t, n), before = steps[steps.indexOf(s) - 1];
  // a mission done before the site had steps stays open, with everything before it
  return !before || !!p.stars[keyOf(t, n)] || done(p, t, n, before);
}
export const missionOpen = (p: Progress, t: Guide, n: number, all = false) => stepOpen(p, t, n, 'mission', all);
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

/** The certificates. The planar robot has no locked steps: its six quizzes finish it. */
export type Certified = Guide | 'planar';
/** When a level was finished, or null if something is still missing. */
export function finished(p: Progress, t: Certified): number | null {
  if (t === 'planar' ? [1, 2, 3, 4, 5, 6].some((n) => !p.badges[keyOf(t, n)]) : nextStage(p, t) !== null) return null;
  const own = (d: Progress['badges']) => Object.entries(d).filter(([k, v]) => k.startsWith(keyOf(t, 1)[0]) && typeof v === 'number').map(([, v]) => v as number);
  const days = t === 'planar' ? own(p.badges) : [...own(p.badges), ...own(p.stars)];
  return days.length ? Math.max(...days) : Date.now(); // from before the site kept dates
}
