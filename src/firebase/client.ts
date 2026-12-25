import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { Platform } from 'react-native';
import { firebaseConfig, firestoreDatabaseId, isFirebaseConfigured } from './config';

interface FirebaseBundle {
  app: FirebaseApp;
  auth: FirebaseAuth.Auth;
  db: Firestore;
}

let bundle: FirebaseBundle | null = null;

/**
 * Initializes Firebase lazily so Local Demo mode never touches the SDK.
 * Firebase's React Native entry point exposes getReactNativePersistence; the
 * default TypeScript declarations only describe the browser/web API, hence the
 * narrow cast below.
 */
export function getFirebase(): FirebaseBundle | null {
  if (!isFirebaseConfigured) return null;
  if (bundle) return bundle;

  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

  let auth: FirebaseAuth.Auth;
  if (Platform.OS === 'web') {
    auth = FirebaseAuth.getAuth(app);
  } else {
    const rnAuth = FirebaseAuth as typeof FirebaseAuth & {
      getReactNativePersistence?: (storage: typeof AsyncStorage) => FirebaseAuth.Persistence;
    };
    const persistence = rnAuth.getReactNativePersistence?.(AsyncStorage);
    auth = persistence
      ? FirebaseAuth.initializeAuth(app, { persistence })
      : FirebaseAuth.getAuth(app);
  }

  const db =
    firestoreDatabaseId && firestoreDatabaseId !== '(default)'
      ? getFirestore(app, firestoreDatabaseId)
      : getFirestore(app);
  bundle = { app, auth, db };
  return bundle;
}

export function firebaseModeLabel(): string {
  return isFirebaseConfigured ? 'Firebase cloud' : 'Local demo';
}
