import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

// Public web config of the Firebase project. It is not a secret: access to
// data is controlled by Firebase security rules.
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

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
