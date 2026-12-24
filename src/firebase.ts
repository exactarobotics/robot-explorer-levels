// The Firebase project that keeps the students' accounts and progress: the
// "firebaseConfig" values from the Firebase console. They are not secret, they
// only say which project this is. What protects the data is firestore.rules.
// Set `live` to null to hide accounts on the site.
export interface FirebaseConfig { apiKey: string; authDomain: string; projectId: string; appId: string }

const live: FirebaseConfig | null = {
  apiKey: 'AIzaSyAgax8ZBVvQVdwI-HGL8cfvciB0dVfGglU',
  authDomain: 'robot-explorer-595a5.firebaseapp.com',
  projectId: 'robot-explorer-595a5',
  appId: '1:317639651883:web:637a06968d0c9b20a1706e',
};

/** `VITE_EMULATOR=1` uses Firebase's local test emulator (see README). */
export const emulator = !!import.meta.env.VITE_EMULATOR;
export const config: FirebaseConfig | null = emulator ? { apiKey: 'test', authDomain: 'localhost', projectId: 'demo-robot-explorer', appId: 'test' } : live;
