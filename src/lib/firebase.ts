import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, reauthenticateWithPopup, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getDownloadURL, getStorage, ref as storageRef, uploadBytesResumable } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
// Let the Firebase app configuration select its configured default bucket.
export const storage = getStorage(app);

export async function uploadVideoToStorage(
  file: File,
  uid: string,
  onProgress: (percent: number) => void = () => {},
): Promise<string> {
  if (!uid || auth.currentUser?.uid !== uid) {
    throw new Error('Sign in with your Google account before uploading a video.');
  }
  const extension = file.name.split('.').pop()?.toLowerCase() || '';
  const allowed = ['mp4', 'mov', 'webm'];
  if (!allowed.includes(extension)) {
    throw new Error('Choose an MP4, MOV, or WebM video.');
  }
  if (file.size <= 0 || file.size > 500 * 1024 * 1024) {
    throw new Error('Video must be larger than 0 bytes and no more than 500 MB.');
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-120);
  const objectRef = storageRef(storage, `users/${uid}/videos/${Date.now()}-${safeName}`);
  const contentType = file.type || (extension === 'mov' ? 'video/quicktime' : `video/${extension}`);
  const task = uploadBytesResumable(objectRef, file, {
    contentType,
    customMetadata: { ownerUid: uid, originalName: safeName },
  });
  return await new Promise<string>((resolve, reject) => {
    task.on(
      'state_changed',
      (snapshot) => {
        const percent = snapshot.totalBytes > 0
          ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
          : 0;
        onProgress(percent);
      },
      (error) => {
        if (error.code === 'storage/unauthorized') {
          reject(new Error('Storage permission denied. Publish the NEXORA Storage security rules, then try again.'));
        } else if (error.code === 'storage/quota-exceeded' || error.code === 'storage/bucket-not-found') {
          reject(new Error('NEXORA video storage is not available. Check Firebase Storage setup and billing.'));
        } else {
          const detail = error && typeof error === 'object'
            ? error as { code?: string; message?: string; customData?: { serverResponse?: string } }
            : null;
          console.error('NEXORA Firebase Storage upload failed:', error);
          if (detail?.code === 'storage/unknown') {
            const response = detail.customData?.serverResponse?.slice(0, 300);
            reject(new Error(
              `Firebase Storage request failed (storage/unknown). Check that the configured bucket "${firebaseConfig.storageBucket}" exists, Storage is enabled, the latest Storage rules are published, and the browser network is not blocking Firebase.${response ? ` Server response: ${response}` : ''}`,
            ));
          } else {
            reject(new Error(detail?.message || 'Video upload failed. Check Firebase Storage configuration and try again.'));
          }
        }
      },
      async () => {
        try {
          resolve(await getDownloadURL(task.snapshot.ref));
        } catch (error) {
          reject(error);
        }
      },
    );
  });
}
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

// YouTube access is requested only after the signed-in user explicitly connects YouTube.
const youtubeAuthProvider = new GoogleAuthProvider();
youtubeAuthProvider.addScope('https://www.googleapis.com/auth/youtube.readonly');
youtubeAuthProvider.setCustomParameters({ prompt: 'consent select_account' });

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);

export async function connectYouTube() {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in to NEXORA before connecting YouTube.');
  const result = await reauthenticateWithPopup(user, youtubeAuthProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) throw new Error('Google did not return a YouTube access token.');
  return { accessToken: credential.accessToken, email: result.user.email ?? user.email ?? '' };
}
export const logOut = () => signOut(auth);

export function formatAuthErrorMessage(err: unknown, lang: 'en' | 'bn'): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/unauthorized-domain') {
    return lang === 'bn'
      ? `এই ডোমেইনটি (${host}) Firebase-এ অনুমোদিত নয়। Firebase Console → Authentication → Settings → Authorized domains-এ "${host}" যোগ করুন।`
      : `This domain (${host}) is not authorized for Google Sign-In. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/popup-blocked') {
    return lang === 'bn'
      ? 'ব্রাউজার লগইন পপআপটি ব্লক করেছে। ব্রাউজারে Pop-ups Allow করে আবার চেষ্টা করুন।'
      : 'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return lang === 'bn'
      ? 'Google লগইন পপআপটি সম্পূর্ণ হওয়ার আগেই বন্ধ হয়েছে। আবার চেষ্টা করুন।'
      : 'The Google sign-in popup was closed before completing. Please try again.';
  }
  if (code === 'auth/network-request-failed') {
    return lang === 'bn'
      ? 'নেটওয়ার্ক সমস্যার কারণে Google লগইন সম্পন্ন হয়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।'
      : 'Network error during Google sign-in. Please check your connection and try again.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return lang === 'bn' ? 'সাইন-ইন সম্পন্ন করা যায়নি।' : 'Sign-in could not be completed.';
}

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
    providerInfo: {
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
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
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

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User must be signed in.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
