import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase } from 'firebase/database';

// Public web config of the Firebase project. It is not a secret: access to
// data is controlled by Firebase security rules (database.rules.json).
const firebaseConfig = {
  apiKey: 'AIzaSyDrQeerlWPJ0d_gZ3acvW54FQmihdAQqK4',
  authDomain: 'kovel-game.firebaseapp.com',
  databaseURL: 'https://kovel-game-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'kovel-game',
  storageBucket: 'kovel-game.firebasestorage.app',
  messagingSenderId: '1028978690479',
  appId: '1:1028978690479:web:c37e96a9b07175d325c75a',
  measurementId: 'G-5LQ72T83R8',
};

/**
 * Local testing: on localhost, `?emulator` talks to the Firebase emulators
 * (`npx firebase emulators:start --only auth,database --project demo-kovel`)
 * instead of the real game.
 */
export const useEmulator =
  ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('emulator');

export const app = initializeApp(
  useEmulator ? { ...firebaseConfig, projectId: 'demo-kovel', databaseURL: 'http://127.0.0.1:9000?ns=demo-kovel-default-rtdb' } : firebaseConfig,
);
export const auth = getAuth(app);
export const db = getDatabase(app);

if (useEmulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectDatabaseEmulator(db, '127.0.0.1', 9000);
}
