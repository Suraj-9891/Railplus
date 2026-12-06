import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

export const isFirebaseGoogleEnabled = () =>
  import.meta.env.VITE_FIREBASE_ENABLED === 'true' &&
  Boolean(import.meta.env.VITE_FIREBASE_API_KEY);

const getFirebaseApp = () => {
  if (getApps().length) return getApps()[0];
  const config = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || undefined,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || undefined,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
    measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || undefined,
  };
  return initializeApp(config);
};

export const signInWithGooglePopup = async () => {
  if (!isFirebaseGoogleEnabled()) {
    throw new Error('Google Login is not enabled in environment configuration');
  }
  const app = getFirebaseApp();
  const auth = getAuth(app);
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    const result = await signInWithPopup(auth, provider);
    return await result.user.getIdToken();
  } catch (err) {
    if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
      throw new Error('Google sign-in popup was closed before completing');
    }
    if (err?.code === 'auth/popup-blocked') {
      throw new Error('Browser blocked the Google sign-in popup. Please allow popups for this site.');
    }
    if (err?.code === 'auth/unauthorized-domain') {
      throw new Error('This domain is not authorized in Firebase Console > Authentication > Settings.');
    }
    throw err;
  }
};
