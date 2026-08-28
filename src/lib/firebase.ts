import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged, User } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);

const config = firebaseConfig as any;

// Always pass firestoreDatabaseId if configured
export const db = config.firestoreDatabaseId
  ? getFirestore(app, config.firestoreDatabaseId)
  : getFirestore(app);

// Ensure authentication is signed in if possible
let authInitialized = false;
export async function ensureAuth(): Promise<User | null> {
  if (auth.currentUser) return auth.currentUser;
  
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        authInitialized = true;
        unsubscribe();
        resolve(user);
      } else if (!authInitialized) {
        authInitialized = true;
        signInAnonymously(auth)
          .then((cred) => {
            unsubscribe();
            resolve(cred.user);
          })
          .catch(() => {
            // Anonymous auth disabled or restricted; unauthenticated firestore access still works with security rules
            unsubscribe();
            resolve(null);
          });
      } else {
        unsubscribe();
        resolve(null);
      }
    });
  });
}

ensureAuth();
