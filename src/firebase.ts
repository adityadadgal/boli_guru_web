import {initializeApp} from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  OfflineLessonRecord,
  QuizAttemptRecord,
  QuizDifficulty,
  StudentProfile,
} from './data/boliGuruData';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({prompt: 'select_account'});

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

// Complete any pending Safari/mobile redirect sign-in silently on load
void getRedirectResult(auth).catch(() => {});

export async function signInWithGoogle(): Promise<User> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as {code?: unknown}).code)
        : '';
    const isTopLevelWindow =
      typeof window !== 'undefined' && window.self === window.top;
    if (
      isTopLevelWindow &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment')
    ) {
      await signInWithRedirect(auth, googleProvider);
      // Redirect navigates away; keep promise pending briefly until navigation occurs
      return new Promise<User>(() => {});
    }
    throw err;
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function hashParentPin(pin: string): Promise<string> {
  const normalized = pin.trim().slice(0, 4);
  const input = `boliguru_pin_v1:${normalized}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback if crypto.subtle is unavailable (e.g. non-HTTPS local LAN testing)
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export interface PersistedStudentProfile extends StudentProfile {
  uid: string;
  parentLanguageCode: string;
  parentPinHash: string;
  guardianConsent: boolean;
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) || `id_${Date.now()}`;
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export async function fetchStudentProfile(uid: string): Promise<PersistedStudentProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid || uid),
      childName: String(d.childName || '').slice(0, 60),
      classLevel: Math.min(5, Math.max(1, Number(d.classLevel) || 3)),
      boardCode: String(d.boardCode || 'MSBSHSE'),
      languageCode: String(d.languageCode || 'mr'),
      parentLanguageCode: String(d.parentLanguageCode || d.languageCode || 'mr'),
      parentPinHash: String(d.parentPinHash || ''),
      guardianConsent: Boolean(d.guardianConsent),
      stars: Math.max(0, Number(d.stars) || 0),
      sessionsCompleted: Math.max(0, Number(d.sessionsCompleted) || 0),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createStudentProfile(
  uid: string,
  input: {
    childName: string;
    classLevel: number;
    boardCode: string;
    languageCode: string;
    parentLanguageCode: string;
    parentPin: string;
    guardianConsent: boolean;
  },
): Promise<PersistedStudentProfile> {
  const path = `users/${uid}`;
  const cleanName = input.childName.trim().slice(0, 60);
  const cleanClass = Math.min(5, Math.max(1, Math.round(input.classLevel)));
  const cleanBoard = input.boardCode.replace(/[^A-Z0-9_-]/g, '').slice(0, 24) || 'CBSE';
  const cleanLang = input.languageCode.replace(/[^a-z-]/g, '').slice(0, 12) || 'mr';
  const cleanParentLang = input.parentLanguageCode.replace(/[^a-z-]/g, '').slice(0, 12) || cleanLang;
  const parentPinHash = await hashParentPin(input.parentPin);

  try {
    await setDoc(doc(db, 'users', uid), {
      uid,
      childName: cleanName,
      classLevel: cleanClass,
      boardCode: cleanBoard,
      languageCode: cleanLang,
      parentLanguageCode: cleanParentLang,
      parentPinHash,
      guardianConsent: Boolean(input.guardianConsent),
      stars: 0,
      sessionsCompleted: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      uid,
      childName: cleanName,
      classLevel: cleanClass,
      boardCode: cleanBoard,
      languageCode: cleanLang,
      parentLanguageCode: cleanParentLang,
      parentPinHash,
      guardianConsent: true,
      stars: 0,
      sessionsCompleted: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudentProfileSettings(
  uid: string,
  patch: Partial<{
    childName: string;
    classLevel: number;
    boardCode: string;
    languageCode: string;
    parentLanguageCode: string;
    parentPinHash: string;
  }>,
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {updatedAt: serverTimestamp()};
  if (patch.childName !== undefined) {
    payload.childName = patch.childName.trim().slice(0, 60);
  }
  if (patch.classLevel !== undefined) {
    payload.classLevel = Math.min(5, Math.max(1, Math.round(patch.classLevel)));
  }
  if (patch.boardCode !== undefined) {
    payload.boardCode = patch.boardCode.replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
  }
  if (patch.languageCode !== undefined) {
    payload.languageCode = patch.languageCode.replace(/[^a-z-]/g, '').slice(0, 12);
  }
  if (patch.parentLanguageCode !== undefined) {
    payload.parentLanguageCode = patch.parentLanguageCode.replace(/[^a-z-]/g, '').slice(0, 12);
  }
  if (patch.parentPinHash !== undefined) {
    payload.parentPinHash = patch.parentPinHash;
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function incrementStudentProgress(
  uid: string,
  starsDelta: number,
  sessionsDelta: number,
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {updatedAt: serverTimestamp()};
  if (starsDelta > 0) payload.stars = increment(Math.round(starsDelta));
  if (sessionsDelta > 0) payload.sessionsCompleted = increment(Math.round(sessionsDelta));
  if (Object.keys(payload).length <= 1) return;

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadSavedLessons(
  uid: string,
  fallbackBoardShort: string,
  fallbackClassLevel: number,
): Promise<OfflineLessonRecord[]> {
  const path = `users/${uid}/lessons`;
  try {
    const q = query(collection(db, 'users', uid, 'lessons'), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || ''),
          languageCode: String(data.languageCode || 'mr'),
          boardShort: fallbackBoardShort,
          classLevel: fallbackClassLevel,
          spokenText: String(data.spokenText || ''),
          storyText: typeof data.storyText === 'string' ? data.storyText : undefined,
          savedAt: toMillis(data.createdAt),
        };
      })
      .sort((a, b) => b.savedAt - a.savedAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveLessonToFirestore(
  uid: string,
  lesson: {
    id: string;
    title: string;
    spokenText: string;
    storyText?: string;
    languageCode: string;
  },
): Promise<void> {
  const lessonId = sanitizeId(lesson.id);
  const path = `users/${uid}/lessons/${lessonId}`;
  const payload: Record<string, unknown> = {
    ownerId: uid,
    title: lesson.title.trim().slice(0, 120) || 'Lesson',
    spokenText: lesson.spokenText.trim().slice(0, 2000) || 'Saved lesson',
    languageCode: lesson.languageCode.replace(/[^a-z-]/g, '').slice(0, 12) || 'mr',
    createdAt: serverTimestamp(),
  };
  if (lesson.storyText && lesson.storyText.trim()) {
    payload.storyText = lesson.storyText.trim().slice(0, 3000);
  }

  try {
    await setDoc(doc(db, 'users', uid, 'lessons', lessonId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadQuizAttempts(uid: string): Promise<QuizAttemptRecord[]> {
  const path = `users/${uid}/quizAttempts`;
  try {
    const q = query(
      collection(db, 'users', uid, 'quizAttempts'),
      where('ownerId', '==', uid),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const diff = String(data.difficulty || 'EASY').toUpperCase();
        const difficulty: QuizDifficulty =
          diff === 'MEDIUM' || diff === 'CHALLENGING' ? diff : 'EASY';
        return {
          id: d.id,
          topic: String(data.topic || ''),
          subject: String(data.subject || 'General'),
          correctCount: Number(data.score) || 0,
          totalQuestions: Number(data.total) || 5,
          difficulty,
          completedAt: toMillis(data.createdAt),
        };
      })
      .sort((a, b) => b.completedAt - a.completedAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveQuizAttemptToFirestore(
  uid: string,
  attempt: QuizAttemptRecord,
  languageCode: string,
): Promise<void> {
  const attemptId = sanitizeId(attempt.id);
  const path = `users/${uid}/quizAttempts/${attemptId}`;
  const safeTotal = Math.min(20, Math.max(1, Math.round(attempt.totalQuestions)));
  const safeScore = Math.min(safeTotal, Math.max(0, Math.round(attempt.correctCount)));

  try {
    await setDoc(doc(db, 'users', uid, 'quizAttempts', attemptId), {
      ownerId: uid,
      topic: attempt.topic.trim().slice(0, 120) || 'Quiz',
      subject: attempt.subject.trim().slice(0, 60) || 'General',
      score: safeScore,
      total: safeTotal,
      difficulty: attempt.difficulty,
      languageCode: languageCode.replace(/[^a-z-]/g, '').slice(0, 12) || 'mr',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAllUserData(uid: string): Promise<void> {
  try {
    const lessonsSnap = await getDocs(
      query(collection(db, 'users', uid, 'lessons'), where('ownerId', '==', uid), limit(100)),
    );
    for (const d of lessonsSnap.docs) {
      await deleteDoc(d.ref);
    }

    const quizSnap = await getDocs(
      query(collection(db, 'users', uid, 'quizAttempts'), where('ownerId', '==', uid), limit(100)),
    );
    for (const d of quizSnap.docs) {
      await deleteDoc(d.ref);
    }

    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}
