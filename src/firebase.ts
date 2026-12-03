import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

// Public web config of the Firebase project. It is not a secret: access to
// data is controlled by Firebase security rules.
const firebaseConfig = {
  apiKey: 'AIzaSyDGltUohufVAc-FMIbO1sIvpd6xWSiaKdU',
  authDomain: 'uniquestone.firebaseapp.com',
  projectId: 'uniquestone',
  storageBucket: 'uniquestone.firebasestorage.app',
  messagingSenderId: '114557024409',
  appId: '1:114557024409:web:23f1e0ad213e9cf7d2e008',
  measurementId: 'G-TZ6SZXTJTF',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
