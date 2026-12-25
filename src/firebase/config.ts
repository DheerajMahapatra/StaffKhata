/**
 * Firebase configuration.
 *
 * The defaults target the StaffKhata Firebase project (staff-khata-6ee91,
 * web app "StaffKhata") with the "(default)" Firestore database, so the app
 * runs in Firebase Cloud mode out of the box.
 *
 * Override any value with EXPO_PUBLIC_* variables (see .env.example). Setting
 * EXPO_PUBLIC_LOCAL_MODE=1, or emptying EXPO_PUBLIC_FIREBASE_API_KEY /
 * EXPO_PUBLIC_FIREBASE_APP_ID, forces Local Demo mode (AsyncStorage only) with
 * no Firebase calls.
 */
const DEFAULTS = {
  apiKey: 'AIzaSyBMgkAG93hoTAF52ioRNq3OrE_HJWoVVwc',
  authDomain: 'staff-khata-6ee91.firebaseapp.com',
  projectId: 'staff-khata-6ee91',
  storageBucket: 'staff-khata-6ee91.firebasestorage.app',
  messagingSenderId: '380112993829',
  appId: '1:380112993829:web:5cb2117316b147f33949cc',
};

/** An explicitly-set env var (even empty) wins over the built-in default. */
function pick(raw: string | undefined, fallback: string): string {
  return raw === undefined ? fallback : raw.trim();
}

const env = {
  apiKey: pick(process.env.EXPO_PUBLIC_FIREBASE_API_KEY, DEFAULTS.apiKey),
  authDomain: pick(process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN, DEFAULTS.authDomain),
  projectId: pick(process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID, DEFAULTS.projectId),
  storageBucket: pick(process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET, DEFAULTS.storageBucket),
  messagingSenderId: pick(
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    DEFAULTS.messagingSenderId,
  ),
  appId: pick(process.env.EXPO_PUBLIC_FIREBASE_APP_ID, DEFAULTS.appId),
};

export const firestoreDatabaseId = pick(
  process.env.EXPO_PUBLIC_FIRESTORE_DATABASE_ID,
  '(default)',
);

/** Set EXPO_PUBLIC_LOCAL_MODE=1 to force Local Demo mode even with cloud defaults. */
const forceLocalMode = pick(process.env.EXPO_PUBLIC_LOCAL_MODE, '').trim() === '1';

export const isFirebaseConfigured = !forceLocalMode && Boolean(env.apiKey && env.appId);

export const firebaseConfig = {
  apiKey: env.apiKey,
  authDomain: env.authDomain,
  projectId: env.projectId,
  storageBucket: env.storageBucket,
  messagingSenderId: env.messagingSenderId,
  appId: env.appId,
};
