import { initializeApp, getApps } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import appletFirebaseConfig from '../../firebase-applet-config.json';

const hasCustomEnvConfig = Boolean(
  import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID,
);

const activeFirebaseConfig = hasCustomEnvConfig
  ? {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain:
        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
        `${import.meta.env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket:
        import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
        `${import.meta.env.VITE_FIREBASE_PROJECT_ID}.firebasestorage.app`,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
      appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
      measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || '',
      firestoreDatabaseId: import.meta.env.VITE_FIREBASE_DATABASE_ID || '',
    }
  : appletFirebaseConfig;

const app = getApps().find((a) => a.name === '[DEFAULT]') ?? initializeApp(activeFirebaseConfig);

const analyticsConfig = {
  apiKey: activeFirebaseConfig.measurementId
    ? activeFirebaseConfig.apiKey
    : 'AIzaSyDx97XY1lCjZivoQLb0qG2GUJu617V5jmU',
  authDomain: activeFirebaseConfig.measurementId
    ? activeFirebaseConfig.authDomain
    : 'mychallo.firebaseapp.com',
  projectId: activeFirebaseConfig.measurementId ? activeFirebaseConfig.projectId : 'mychallo',
  storageBucket: activeFirebaseConfig.measurementId
    ? activeFirebaseConfig.storageBucket
    : 'mychallo.firebasestorage.app',
  messagingSenderId: activeFirebaseConfig.measurementId
    ? activeFirebaseConfig.messagingSenderId
    : '647866323574',
  appId: activeFirebaseConfig.measurementId
    ? activeFirebaseConfig.appId
    : '1:647866323574:web:0a3f07e90532640bd2c557',
  measurementId: activeFirebaseConfig.measurementId || 'G-T6BKT70GHZ',
};

export let analytics: Analytics | null = null;
if (typeof window !== 'undefined') {
  void isSupported()
    .then((supported) => {
      if (supported) {
        const analyticsApp =
          getApps().find((a) => a.name === 'analytics') ?? initializeApp(analyticsConfig, 'analytics');
        analytics = getAnalytics(analyticsApp);
      }
    })
    .catch(() => {
      // Analytics unavailable in restricted browser contexts
    });
}

export const db = activeFirebaseConfig.firestoreDatabaseId
  ? getFirestore(app, activeFirebaseConfig.firestoreDatabaseId)
  : getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export const signInWithGoogle = async () => {
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/popup-blocked' && typeof window !== 'undefined' && window.self === window.top) {
      return signInWithRedirect(auth, googleProvider);
    }
    throw err;
  }
};
export const loginWithEmail = (email: string, password: string) =>
  signInWithEmailAndPassword(auth, email, password);
export const registerWithEmail = async (email: string, password: string) => {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // Verification email optional if SMTP rate-limited
  }
  return cred;
};
export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email);
export const logOut = () => signOut(auth);
