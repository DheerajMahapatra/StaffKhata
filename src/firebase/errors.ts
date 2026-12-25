interface FirebaseLikeError {
  code?: string;
  message?: string;
}

/** Converts Firebase / network errors into calm, actionable user-facing copy. */
export function friendlyError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  const err = error as FirebaseLikeError;
  const code = (err.code || '').replace(/^(auth|firestore)\//, '');

  switch (code) {
    case 'invalid-credential':
    case 'wrong-password':
    case 'user-not-found':
    case 'invalid-login-credentials':
      return 'Incorrect username or password. Check your details and try again.';
    case 'email-already-in-use':
      return 'Incorrect password for this account.';
    case 'weak-password':
      return 'Password is too weak. Use at least 6 characters.';
    case 'invalid-email':
      return 'That username has characters Firebase cannot use. Use letters, numbers, dot, dash or underscore.';
    case 'user-disabled':
      return 'This account has been disabled. Contact your administrator.';
    case 'too-many-requests':
      return 'Too many attempts. Please wait a minute and try again.';
    case 'network-request-failed':
    case 'unavailable':
      return 'Network unavailable. Check your internet connection and try again.';
    case 'operation-not-allowed':
      return 'Email/Password sign-in is disabled. Enable it in Firebase Console → Authentication → Sign-in method.';
    case 'permission-denied':
    case 'insufficient-permissions':
      return 'Firestore permission denied. Publish the StaffKhata firestore.rules and check the database ID.';
    case 'unauthenticated':
      return 'Your session expired. Please sign in again.';
    case 'not-found':
      return 'Firestore database or document not found. Check EXPO_PUBLIC_FIRESTORE_DATABASE_ID and create the database.';
    case 'failed-precondition':
      return 'Firestore needs an index or setup step before this query can run.';
    case 'resource-exhausted':
      return 'Firebase quota reached. Please try again later.';
    case 'configuration-not-found':
      return 'Firebase Authentication is not configured for this project. Enable Email/Password sign-in.';
    default:
      if (err.message && !/firebase/i.test(err.message)) return err.message;
      return err.message || fallback;
  }
}

export function isAuthCredentialError(error: unknown): boolean {
  const code = ((error as FirebaseLikeError)?.code || '').replace(/^auth\//, '');
  return [
    'invalid-credential',
    'wrong-password',
    'user-not-found',
    'invalid-login-credentials',
  ].includes(code);
}
