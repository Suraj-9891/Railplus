import admin from 'firebase-admin';
import { env } from './env.js';
import { logger } from './logger.js';
import { AppError } from '../utils/AppError.js';

let firebaseReady = false;
let verifierOverride = null;

export const setFirebaseVerifierOverride = (fn) => {
  verifierOverride = fn;
};

export const isFirebaseAdminConfigured = () =>
  Boolean(env.firebaseProjectId && env.firebaseClientEmail && env.firebasePrivateKey);

export const initFirebaseAdmin = () => {
  if (firebaseReady) return true;
  if (!isFirebaseAdminConfigured()) {
    return false;
  }
  try {
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: env.firebaseProjectId,
          clientEmail: env.firebaseClientEmail,
          privateKey: env.firebasePrivateKey,
        }),
      });
    }
    firebaseReady = true;
    logger.info('Firebase Admin initialized for customer Google Login');
    return true;
  } catch (err) {
    logger.warn('Firebase Admin initialization skipped', { error: err.message });
    return false;
  }
};

export const verifyFirebaseIdToken = async (idToken) => {
  if (verifierOverride) {
    return verifierOverride(idToken);
  }
  if (!initFirebaseAdmin()) {
    throw new AppError(
      'Firebase Google Login is not configured on this server',
      503,
      'FIREBASE_NOT_CONFIGURED'
    );
  }
  try {
    return await admin.auth().verifyIdToken(idToken, true);
  } catch (err) {
    throw new AppError(
      `Invalid or expired Google sign-in token: ${err.message}`,
      401,
      'INVALID_GOOGLE_TOKEN'
    );
  }
};
