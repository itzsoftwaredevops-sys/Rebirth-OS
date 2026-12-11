import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getFirebaseEnvConfig } from '@/config/env';

let emulatorsConnected = false;

export function getFirebaseApp(): FirebaseApp {
  const existing = getApps();
  if (existing.length > 0) {
    return existing[0];
  }
  const config = getFirebaseEnvConfig();
  return initializeApp({
    apiKey: config.apiKey,
    authDomain: config.authDomain,
    projectId: config.projectId,
    storageBucket: config.storageBucket,
    messagingSenderId: config.messagingSenderId,
    appId: config.appId,
  });
}

export function getFirebaseServices(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  const app = getFirebaseApp();
  const auth = getAuth(app);
  const db = getFirestore(app);
  const config = getFirebaseEnvConfig();

  if (config.useEmulators && !emulatorsConnected) {
    connectAuthEmulator(auth, config.authEmulatorUrl, { disableWarnings: true });
    connectFirestoreEmulator(db, config.firestoreEmulatorHost, config.firestoreEmulatorPort);
    emulatorsConnected = true;
  }

  return { app, auth, db };
}
