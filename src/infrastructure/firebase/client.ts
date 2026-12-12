import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  type AppCheck,
} from 'firebase/app-check';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getFirebaseEnvConfig } from '@/config/env';

let emulatorsConnected = false;
let appCheckInstance: AppCheck | null = null;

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

function initAppCheckBeforeServices(app: FirebaseApp): AppCheck | null {
  const config = getFirebaseEnvConfig();
  if (typeof window === 'undefined' || !config.appCheckSiteKey) {
    return null;
  }
  if (appCheckInstance) {
    return appCheckInstance;
  }

  // Strictly excluded from production builds via import.meta.env.DEV dead-code elimination
  if (import.meta.env.DEV && config.enableAppCheckDebug) {
    (
      self as typeof self & { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string }
    ).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  }

  appCheckInstance = initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(config.appCheckSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
  return appCheckInstance;
}

export function getFirebaseServices(): {
  app: FirebaseApp;
  appCheck: AppCheck | null;
  auth: Auth;
  db: Firestore;
} {
  const app = getFirebaseApp();
  const appCheck = initAppCheckBeforeServices(app);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const config = getFirebaseEnvConfig();

  if (config.useEmulators && !emulatorsConnected) {
    connectAuthEmulator(auth, config.authEmulatorUrl, { disableWarnings: true });
    connectFirestoreEmulator(db, config.firestoreEmulatorHost, config.firestoreEmulatorPort);
    emulatorsConnected = true;
  }

  return { app, appCheck, auth, db };
}
