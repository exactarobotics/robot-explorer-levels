// The student's account and saved progress, in Firebase. Loaded only when needed.
import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, browserSessionPersistence, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, initializeAuth, reauthenticateWithCredential, sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { connectFirestoreEmulator, deleteDoc, doc, FieldPath, getDoc, getFirestore, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore/lite';
import { clearGuest, enter, guest, keepBase, leave, loadBase, user } from './account.ts';
import { config, emulator } from './firebase.ts';
import { both, copy, empty, fromStudent, merge, type Progress } from './progress.ts';

const app = initializeApp(config!);
const auth = initializeAuth(app, { persistence: [browserLocalPersistence, browserSessionPersistence] });
const db = getFirestore(app);
if (emulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
const place = (uid: string) => doc(db, 'students', uid);

async function fetchProgress(uid: string) {
  const d = await getDoc(place(uid));
  return d.exists() ? fromStudent(d.data()) : null;
}
// The first Robot Explorer site uses the same accounts, with one document per
// student. Everything from this site is one entry in it, `code.levels`, so the
// two never overwrite each other and the database rules stay as they are.
const create = (uid: string, p: Progress) => setDoc(place(uid), { name: p.name, level: 2, badges: {}, stars: {}, code: { levels: JSON.stringify(p) }, created: serverTimestamp(), updated: serverTimestamp() });
const send = (uid: string, p: Progress) => updateDoc(place(uid), 'name', p.name, new FieldPath('code', 'levels'), JSON.stringify(p), 'updated', serverTimestamp());

// ---- signing up and in ---------------------------------------------------------------
const persist = (stay: boolean) => setPersistence(auth, stay ? browserLocalPersistence : browserSessionPersistence);

export async function signUp(name: string, email: string, password: string, stay: boolean, bring: boolean) {
  await persist(stay);
  const { user: u } = await createUserWithEmailAndPassword(auth, email, password);
  const p = { ...(bring ? guest() : empty()), name };
  // If this fails, the first sync on the next page creates it.
  const saved = await create(u.uid, p).then(() => true, () => false);
  enter({ uid: u.uid, name }, stay, p, saved ? p : empty());
  if (bring) clearGuest();
}
export async function signIn(email: string, password: string, stay: boolean, bring: boolean) {
  await persist(stay);
  const { user: u } = await signInWithEmailAndPassword(auth, email, password);
  const there = (await fetchProgress(u.uid)) ?? empty(), g = guest();
  const p = bring ? { ...there, badges: both(there.badges, g.badges), stars: both(there.stars, g.stars), steps: both(there.steps, g.steps), code: { ...g.code, ...there.code } } : there;
  enter({ uid: u.uid, name: there.name || 'Explorer' }, stay, p, there);
  if (bring) clearGuest();
}
export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email);
export async function leaveAccount() {
  await signOut(auth);
  leave();
}
export async function deleteAccount(password: string) {
  await auth.authStateReady();
  const u = auth.currentUser!;
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email!, password));
  await deleteDoc(place(u.uid));
  await deleteUser(u);
  leave();
}
export async function email() {
  await auth.authStateReady();
  return auth.currentUser?.email ?? '';
}

// ---- keeping the progress in step --------------------------------------------------------
/** Is the student still signed in? (Not after a deleted account or a closed session.) */
export async function valid() {
  await auth.authStateReady();
  return auth.currentUser?.uid === user?.uid;
}
/** Fetch the account's copy, join it with this one and save the result. */
export async function sync(here: Progress): Promise<Progress> {
  const there = await fetchProgress(user!.uid);
  const all = there ? merge(loadBase(), here, there) : copy(here);
  if (there) await send(user!.uid, all);
  else await create(user!.uid, all);
  keepBase(all);
  return all;
}
/** Send this copy, joined with what another computer may have saved since. */
export async function push(here: Progress) {
  const p = copy(here), there = await fetchProgress(user!.uid);
  if (there) await send(user!.uid, merge(loadBase(), p, there));
  else await create(user!.uid, p);
  keepBase(p); // not the joined one: what only the other computer has must not look removed here
}
