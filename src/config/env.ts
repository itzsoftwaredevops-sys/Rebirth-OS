export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  useEmulators: boolean;
  authEmulatorUrl: string;
  firestoreEmulatorHost: string;
  firestoreEmulatorPort: number;
}

export function getFirebaseEnvConfig(): FirebaseEnvConfig {
  const env = import.meta.env;
  return {
    apiKey: env.VITE_FIREBASE_API_KEY || 'demo-api-key',
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'demo-rebirth-os.firebaseapp.com',
    projectId: env.VITE_FIREBASE_PROJECT_ID || 'demo-rebirth-os',
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || 'demo-rebirth-os.appspot.com',
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '000000000000',
    appId: env.VITE_FIREBASE_APP_ID || '1:000000000000:web:0000000000000000000000',
    useEmulators: env.VITE_USE_FIREBASE_EMULATORS === 'true',
    authEmulatorUrl: env.VITE_FIREBASE_AUTH_EMULATOR_URL || 'http://127.0.0.1:9099',
    firestoreEmulatorHost: env.VITE_FIREBASE_FIRESTORE_EMULATOR_HOST || '127.0.0.1',
    firestoreEmulatorPort: Number(env.VITE_FIREBASE_FIRESTORE_EMULATOR_PORT || '8080'),
  };
}
