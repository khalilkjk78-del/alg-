import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  collection,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export interface CloudUserProfile {
  uid: string;
  nickname: string;
  email?: string;
  moneyDzd: number;
  loveMeter: number;
  activeVehicleId: string;
  ownedVehicles: string[];
  activeWeaponId: string;
  ownedWeapons: string[];
  bestScore: number;
  escapesCompleted: number;
  crimesCommitted: number;
}

export interface LeaderboardEntry {
  uid: string;
  nickname: string;
  score: number;
  moneyDzd: number;
  escapesCompleted: number;
  activeVehicleName: string;
}

export function sanitizeNickname(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, 24);
}

export async function signInWithGoogleAccount(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

export async function loadUserProfile(uid: string): Promise<CloudUserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid ?? uid),
      nickname: String(d.nickname ?? 'ابن العاصمة'),
      email: typeof d.email === 'string' ? d.email : undefined,
      moneyDzd: Number(d.moneyDzd ?? 45000),
      loveMeter: Number(d.loveMeter ?? 55),
      activeVehicleId: String(d.activeVehicleId ?? 'tmax_style_560'),
      ownedVehicles: Array.isArray(d.ownedVehicles) ? d.ownedVehicles.map(String) : ['tmax_style_560'],
      activeWeaponId: String(d.activeWeaponId ?? 'folding_classic'),
      ownedWeapons: Array.isArray(d.ownedWeapons) ? d.ownedWeapons.map(String) : ['folding_classic'],
      bestScore: Number(d.bestScore ?? 0),
      escapesCompleted: Number(d.escapesCompleted ?? 0),
      crimesCommitted: Number(d.crimesCommitted ?? 0),
    };
  } catch (err) {
    // Allow graceful fallback if permission denied on fresh unverified account
    console.warn('Could not read profile:', path, err);
    return null;
  }
}

export async function saveUserProfile(profile: CloudUserProfile): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== profile.uid || !user.emailVerified) return;

  const docRef = doc(db, 'users', profile.uid);
  const nickname = sanitizeNickname(profile.nickname);
  if (nickname.length < 2) return;

  const payload = {
    uid: profile.uid,
    nickname,
    moneyDzd: Math.max(0, Math.min(100000000, Math.floor(profile.moneyDzd))),
    loveMeter: Math.max(0, Math.min(100, Math.floor(profile.loveMeter))),
    activeVehicleId: profile.activeVehicleId.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 48) || 'maxi_560',
    ownedVehicles: profile.ownedVehicles.slice(0, 20).map((v) => v.slice(0, 48)),
    activeWeaponId: profile.activeWeaponId.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 48) || 'folding_classic',
    ownedWeapons: profile.ownedWeapons.slice(0, 12).map((w) => w.slice(0, 48)),
    bestScore: Math.max(0, Math.min(10000000, Math.floor(profile.bestScore))),
    escapesCompleted: Math.max(0, Math.min(100000, Math.floor(profile.escapesCompleted))),
    crimesCommitted: Math.max(0, Math.min(100000, Math.floor(profile.crimesCommitted))),
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      await setDoc(docRef, {
        ...payload,
        email: (user.email ?? '').slice(0, 160),
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, existingLabel(profile.uid), `users/${profile.uid}`);
  }
}

function existingLabel(_uid: string): OperationType {
  return OperationType.WRITE;
}

export async function upsertLeaderboardEntry(entry: LeaderboardEntry): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== entry.uid || !user.emailVerified) return;

  const nickname = sanitizeNickname(entry.nickname);
  if (nickname.length < 2) return;

  const docRef = doc(db, 'leaderboard', entry.uid);
  const payload = {
    uid: entry.uid,
    nickname,
    score: Math.max(0, Math.min(10000000, Math.floor(entry.score))),
    moneyDzd: Math.max(0, Math.min(100000000, Math.floor(entry.moneyDzd))),
    escapesCompleted: Math.max(0, Math.min(100000, Math.floor(entry.escapesCompleted))),
    activeVehicleName: entry.activeVehicleName.trim().slice(0, 48) || 'ماكسي 560',
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leaderboard/${entry.uid}`);
  }
}

export async function fetchLeaderboard(maxItems = 25): Promise<LeaderboardEntry[]> {
  const safeLimit = Math.max(1, Math.min(50, maxItems));
  try {
    const q = query(
      collection(db, 'leaderboard'),
      orderBy('score', 'desc'),
      limit(safeLimit),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        uid: String(d.uid ?? docSnap.id),
        nickname: String(d.nickname ?? 'مجهول'),
        score: Number(d.score ?? 0),
        moneyDzd: Number(d.moneyDzd ?? 0),
        escapesCompleted: Number(d.escapesCompleted ?? 0),
        activeVehicleName: String(d.activeVehicleName ?? 'ماكسي 560'),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaderboard');
  }
}
