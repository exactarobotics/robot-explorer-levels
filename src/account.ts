// Who is using this computer, and where their progress is kept in the browser.
// Firebase itself (cloud.ts) is only downloaded for students who sign in.
import { config } from './firebase.ts';
import { empty, tidy, type Progress } from './progress.ts';

// The first Robot Explorer site has the same address and the same accounts, so this
// site keeps its own names here: neither can mix up the other's progress.
export interface User { uid: string; name: string }
const WHO = 'robot-explorer-levels.user', KEY = 'robot-explorer-levels.v1';

const read = (s: Storage, k: string) => { try { return JSON.parse(s.getItem(k) ?? 'null'); } catch { return null; } };
const write = (s: Storage, k: string, v: unknown) => { try { s.setItem(k, JSON.stringify(v)); } catch { /* full, or a private window */ } };

/** The signed-in student. "Stay signed in" keeps them in localStorage, otherwise they are gone when the tab closes. */
export const user: User | null = config ? read(sessionStorage, WHO) ?? read(localStorage, WHO) : null;
const store = user && read(sessionStorage, WHO) ? sessionStorage : localStorage;
const mine = (uid?: string) => (uid ? `${KEY}.${uid}` : KEY);

export const load = () => tidy(read(store, mine(user?.uid)));
export const keep = (p: Progress) => write(store, mine(user?.uid), p);
/** Which parts of the videos were played, on this computer only: a student can stop and go on later. */
const seenKey = (uid?: string) => `${mine(uid)}.watched`;
export const watched = (video: string): [number, number][] => { const p = (read(store, seenKey(user?.uid)) ?? {})[video]; return Array.isArray(p) ? p : []; };
export const keepWatched = (video: string, parts: [number, number][]) => write(store, seenKey(user?.uid), { ...read(store, seenKey(user?.uid)), [video]: parts });
/** Calls `f` when another tab saved progress of the same student. */
export const otherTab = (f: () => void) => addEventListener('storage', (e) => { if (e.storageArea === store && e.key === mine(user?.uid) && e.newValue) f(); });
/** What the account held when this computer last talked to it. */
export const loadBase = () => tidy(read(store, `${mine(user!.uid)}.base`) ?? empty());
export const keepBase = (p: Progress) => write(store, `${mine(user!.uid)}.base`, p);

/** Progress made on this computer without an account. */
export const guest = () => tidy(read(localStorage, KEY));
export const clearGuest = () => localStorage.removeItem(KEY);

/** Remember who signed in. The page has to load again afterwards. */
export function enter(u: User, stay: boolean, p: Progress, base: Progress) {
  leave(u.uid);
  const s = stay ? localStorage : sessionStorage;
  write(s, WHO, u);
  write(s, mine(u.uid), p);
  write(s, `${mine(u.uid)}.base`, base);
}
/** Forget the student on this computer. */
export function leave(uid = user?.uid) {
  for (const s of [localStorage, sessionStorage]) for (const k of [WHO, mine(uid ?? '-'), `${mine(uid ?? '-')}.base`, seenKey(uid ?? '-')]) s.removeItem(k);
}
export function rename(name: string) {
  if (user && name && user.name !== name) { user.name = name; write(store, WHO, user); }
}

/** Studying needs an account: without one, a page sends the student to sign in and back here afterwards. */
export const signedOut = !!config && !user;
export function studyNeedsAccount() {
  if (!signedOut) return;
  document.documentElement.style.visibility = 'hidden'; // no flash of the lesson
  const page = location.pathname.split('/').pop() || './';
  location.replace(`account.html?next=${encodeURIComponent(page + location.search + location.hash)}`);
}

/** The "Sign in" button in the top bar, or the student's name. */
export function accountButton() {
  const a = document.getElementById('account') as HTMLAnchorElement | null;
  if (!a) return;
  a.hidden = !config;
  a.innerHTML = '<span aria-hidden="true">👤</span><span class="word"></span>';
  a.querySelector('.word')!.textContent = user ? user.name.split(' ')[0] || 'My progress' : 'Sign in';
  a.setAttribute('aria-label', user ? `My progress, ${user.name}` : 'Sign in or sign up');
}
