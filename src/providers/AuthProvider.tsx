import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getFirebase } from '@/firebase/client';
import { isFirebaseConfigured } from '@/firebase/config';
import { friendlyError, isAuthCredentialError } from '@/firebase/errors';
import {
  clearStoredSession,
  readRevokedStaffIds,
  readShop,
  readStoredSession,
  verifyOrRegisterLocalOwner,
  writeStoredSession,
} from '@/storage/localStore';
import type {
  OwnerProfile,
  StaffDirectoryEntry,
  StaffLinkRecord,
} from '@/types/khata';
import {
  isValidShopCode,
  makeLookupKey,
  normalizePhone,
  normalizeShopCode,
  ownerAuthEmail,
  staffAuthEmail,
  staffAuthPassword,
  usernameAuthSlug,
} from '@/utils/keys';

export interface OwnerSession {
  mode: 'owner';
  backend: 'local' | 'firebase';
  uid: string;
  email: string;
  username: string;
  profile: OwnerProfile;
}

export interface StaffSession {
  mode: 'staff';
  backend: 'local' | 'firebase';
  uid: string;
  lookupKey: string;
  shopCode: string;
  phone: string;
  staffId: string;
  staffName: string;
  role: string;
  dailyRate: number;
  shopName: string;
}

export type AuthSession = OwnerSession | StaffSession;

interface AuthContextValue {
  session: AuthSession | null;
  loading: boolean;
  cloudEnabled: boolean;
  signInOwner: (input: { shopCode: string; username: string; password: string }) => Promise<void>;
  signInStaff: (input: { shopCode: string; phone: string }) => Promise<void>;
  signOut: () => Promise<void>;
  updateSessionProfile: (profile: OwnerProfile) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function usernameFromOwnerEmail(email: string | null | undefined): string {
  if (!email) return 'Owner';
  const local = email.split('@')[0] || '';
  const parts = local.split('.');
  if (parts.length > 1) parts.pop();
  return parts.join('.') || 'Owner';
}

function sessionFromDirectory(
  uid: string,
  entry: StaffDirectoryEntry,
  lookupKey: string,
): StaffSession {
  return {
    mode: 'staff',
    backend: 'firebase',
    uid,
    lookupKey,
    shopCode: entry.shopCode,
    phone: normalizePhone(entry.phone || ''),
    staffId: entry.staffId || '',
    staffName: entry.staffName || 'Staff',
    role: entry.role || '',
    dailyRate: Number(entry.dailyRate) || 0,
    shopName: entry.shopName || 'My Shop',
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const sessionRef = useRef<AuthSession | null>(null);
  const busyRef = useRef(false);

  const applySession = useCallback(async (next: AuthSession | null) => {
    sessionRef.current = next;
    setSession(next);
    if (next) await writeStoredSession(next);
    else await clearStoredSession();
  }, []);

  const hydrateFirebaseUser = useCallback(async (user: User): Promise<AuthSession | null> => {
    const fb = getFirebase();
    if (!fb) return null;
    const stored = await readStoredSession<AuthSession>();
    const storedMatches =
      stored && stored.backend === 'firebase' && stored.uid === user.uid ? stored : null;

    let networkBlocked = false;

    // 1) Staff accounts are recognised through staffLinks/{staffUid}.
    try {
      const linkSnap = await getDoc(doc(fb.db, 'staffLinks', user.uid));
      if (linkSnap.exists()) {
        const link = linkSnap.data() as StaffLinkRecord;
        const lookupKey = link.lookupKey;
        if (lookupKey) {
          try {
            const dirSnap = await getDoc(doc(fb.db, 'staffDirectory', lookupKey));
            if (dirSnap.exists()) {
              return sessionFromDirectory(user.uid, dirSnap.data() as StaffDirectoryEntry, lookupKey);
            }
          } catch {
            networkBlocked = true;
          }
        }
        if (storedMatches?.mode === 'staff') return storedMatches;
      }
    } catch {
      networkBlocked = true;
    }

    // 2) Owner profile lives at users/{uid}.
    try {
      const userSnap = await getDoc(doc(fb.db, 'users', user.uid));
      if (userSnap.exists()) {
        const raw = userSnap.data();
        const profile: OwnerProfile = {
          shopCode: raw.shopCode || '',
          shopName: raw.shopName || 'My Shop',
          createdAt: raw.createdAt,
          updatedAt: raw.updatedAt,
        };
        const username =
          storedMatches?.mode === 'owner'
            ? storedMatches.username
            : usernameFromOwnerEmail(user.email);
        return {
          mode: 'owner',
          backend: 'firebase',
          uid: user.uid,
          email: user.email || ownerAuthEmail(username, profile.shopCode),
          username,
          profile,
        };
      }
    } catch {
      networkBlocked = true;
    }

    if (storedMatches && networkBlocked) return storedMatches;
    return null;
  }, []);

  useEffect(() => {
    let mounted = true;

    if (!isFirebaseConfigured) {
      (async () => {
        try {
          const stored = await readStoredSession<AuthSession>();
          if (mounted && stored && stored.backend === 'local') {
            sessionRef.current = stored;
            setSession(stored);
          }
        } finally {
          if (mounted) setLoading(false);
        }
      })();
      return () => {
        mounted = false;
      };
    }

    const fb = getFirebase();
    if (!fb) {
      setLoading(false);
      return () => undefined;
    }

    const unsubscribe = onAuthStateChanged(fb.auth, async (user) => {
      if (!mounted) return;
      if (busyRef.current) return;
      if (!user) {
        sessionRef.current = null;
        setSession(null);
        setLoading(false);
        return;
      }
      const current = sessionRef.current;
      if (current && current.backend === 'firebase' && current.uid === user.uid) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const hydrated = await hydrateFirebaseUser(user);
        if (!mounted) return;
        if (hydrated) {
          sessionRef.current = hydrated;
          setSession(hydrated);
          await writeStoredSession(hydrated);
        } else {
          await fbSignOut(fb.auth).catch(() => undefined);
          sessionRef.current = null;
          setSession(null);
          await clearStoredSession();
        }
      } catch {
        sessionRef.current = null;
        setSession(null);
      } finally {
        if (mounted) setLoading(false);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [hydrateFirebaseUser]);

  const signInOwner = useCallback(
    async (input: { shopCode: string; username: string; password: string }) => {
      const shopCode = normalizeShopCode(input.shopCode);
      const username = input.username.trim();
      const password = input.password;
      const fb = getFirebase();

      if (!isValidShopCode(shopCode)) {
        throw new Error('Shop code must be 4–10 letters or numbers.');
      }
      if (!username) throw new Error('Enter your username.');
      if (password.length < 6) throw new Error('Password must be at least 6 characters.');

      if (!fb) {
        const data = await verifyOrRegisterLocalOwner(shopCode, username, password, 'My Shop');
        const next: OwnerSession = {
          mode: 'owner',
          backend: 'local',
          uid: `local-owner-${data.profile.shopCode}`,
          email: `${usernameAuthSlug(username)}.${shopCode.toLowerCase()}@staffkhata.local`,
          username,
          profile: data.profile,
        };
        await applySession(next);
        return;
      }

      const slug = usernameAuthSlug(username);
      if (!/^[a-z0-9._-]{3,30}$/.test(slug)) {
        throw new Error('Username must be 3–30 characters using letters, numbers, dot, dash or underscore.');
      }

      const email = ownerAuthEmail(username, shopCode);
      busyRef.current = true;
      try {
        let credential;
        let createdAuthUser = false;
        try {
          credential = await signInWithEmailAndPassword(fb.auth, email, password);
        } catch (signInError) {
          if (!isAuthCredentialError(signInError)) throw signInError;
          try {
            credential = await createUserWithEmailAndPassword(fb.auth, email, password);
            createdAuthUser = true;
          } catch (createError: any) {
            if (createError?.code === 'auth/email-already-in-use') {
              throw new Error('Incorrect password for this account. Check your password and try again.');
            }
            throw createError;
          }
        }

        const uid = credential.user.uid;
        const userRef = doc(fb.db, 'users', uid);
        const shopRef = doc(fb.db, 'shopCodes', shopCode);

        // A failed first-time sign-in must not leave an orphaned Auth account
        // behind: otherwise retries report "Incorrect password" even though no
        // shop profile was ever created for this username + shop code.
        const rollbackFreshAuthUser = async () => {
          if (!createdAuthUser) return;
          createdAuthUser = false;
          await credential.user.delete().catch(() => undefined);
        };

        let snap;
        try {
          snap = await getDoc(userRef);
        } catch (readError) {
          await rollbackFreshAuthUser();
          throw readError;
        }
        if (!snap.exists()) {
          try {
            await runTransaction(fb.db, async (transaction) => {
              const shopSnap = await transaction.get(shopRef);
              if (shopSnap.exists() && shopSnap.data()?.ownerUid !== uid) {
                throw new Error(
                  `Shop code ${shopCode} is already used by another owner. If this is your shop, check the username you entered; to create a new shop, choose a different shop code.`,
                );
              }
              if (!shopSnap.exists()) {
                transaction.set(shopRef, {
                  ownerUid: uid,
                  shopName: 'My Shop',
                  updatedAt: serverTimestamp(),
                });
              }
              transaction.set(userRef, {
                shopCode,
                shopName: 'My Shop',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            });
          } catch (claimError) {
            await rollbackFreshAuthUser();
            throw claimError;
          }
          snap = await getDoc(userRef);
        }

        const raw = snap.data();
        if (!raw) throw new Error('Could not load your owner profile. Please try again.');
        const profile: OwnerProfile = {
          shopCode: raw.shopCode || shopCode,
          shopName: raw.shopName || 'My Shop',
          createdAt: raw.createdAt,
          updatedAt: raw.updatedAt,
        };
        if (profile.shopCode !== shopCode) {
          throw new Error(
            `This owner account is linked to shop code ${profile.shopCode}. Sign in using that shop code.`,
          );
        }

        const next: OwnerSession = {
          mode: 'owner',
          backend: 'firebase',
          uid,
          email: credential.user.email || email,
          username: slug,
          profile,
        };
        await applySession(next);
      } catch (error) {
        if (fb.auth.currentUser) await fbSignOut(fb.auth).catch(() => undefined);
        await clearStoredSession();
        throw new Error(friendlyError(error));
      } finally {
        busyRef.current = false;
      }
    },
    [applySession],
  );

  const signInStaff = useCallback(
    async (input: { shopCode: string; phone: string }) => {
      const shopCode = normalizeShopCode(input.shopCode);
      const rawDigits = (input.phone || '').replace(/\D/g, '');
      if (!isValidShopCode(shopCode)) {
        throw new Error('Shop code must be 4–10 letters or numbers.');
      }
      if (rawDigits.length < 7 || rawDigits.length > 15) {
        throw new Error('Enter a valid phone number (7–15 digits).');
      }
      const phone = normalizePhone(rawDigits);
      const lookupKey = makeLookupKey(shopCode, phone);
      const fb = getFirebase();

      if (!fb) {
        const data = await readShop(shopCode);
        const staff = data.staff.find(
          (member) => normalizePhone(member.phone) === phone && member.active !== false,
        );
        if (!staff) {
          throw new Error(
            'No staff login found for this shop code and phone. Ask your owner to add your number and tap “Sync Staff Phone Views”.',
          );
        }
        const revoked = await readRevokedStaffIds(shopCode);
        if (revoked.includes(staff.id)) {
          throw new Error(
            'This phone login was reset by your owner. Ask them to tap “Sync Staff Phone Views” to enable it again.',
          );
        }
        const next: StaffSession = {
          mode: 'staff',
          backend: 'local',
          uid: `local-staff-${shopCode}-${staff.id}`,
          lookupKey,
          shopCode,
          phone,
          staffId: staff.id,
          staffName: staff.name,
          role: staff.role || '',
          dailyRate: staff.dailyRate,
          shopName: data.profile.shopName || 'My Shop',
        };
        await applySession(next);
        return;
      }

      const email = staffAuthEmail(shopCode, phone);
      const password = staffAuthPassword(shopCode, phone);
      busyRef.current = true;
      try {
        let credential;
        try {
          credential = await signInWithEmailAndPassword(fb.auth, email, password);
        } catch (signInError) {
          if (!isAuthCredentialError(signInError)) throw signInError;
          try {
            credential = await createUserWithEmailAndPassword(fb.auth, email, password);
          } catch (createError: any) {
            if (createError?.code === 'auth/email-already-in-use') {
              throw new Error(
                'Could not sign in this phone login. Ask your owner to tap “Sync Staff Phone Views”.',
              );
            }
            throw createError;
          }
        }

        const uid = credential.user.uid;
        const dirRef = doc(fb.db, 'staffDirectory', lookupKey);
        const dirSnap = await getDoc(dirRef);
        if (!dirSnap.exists()) {
          throw new Error(
            'No staff login found for this shop code and phone. Ask your owner to add your number and tap “Sync Staff Phone Views”.',
          );
        }
        const entry = dirSnap.data() as StaffDirectoryEntry;
        if (entry.active === false) {
          throw new Error('This staff login is inactive. Contact your shop owner.');
        }
        if (entry.shopCode !== shopCode || normalizePhone(entry.phone || '') !== phone) {
          throw new Error('Staff login details do not match. Ask your owner to Sync Staff Phone Views again.');
        }
        if (entry.boundUid && entry.boundUid !== uid) {
          throw new Error(
            'This phone login was reset. Ask your owner to tap “Sync Staff Phone Views” again.',
          );
        }

        // UID binding — the Firestore rules only let the staff member update
        // boundUid/lastLoginAt while the owner controls everything else.
        await updateDoc(dirRef, { boundUid: uid, lastLoginAt: serverTimestamp() });
        const link: StaffLinkRecord = {
          lookupKey,
          shopCode,
          phone,
          staffName: entry.staffName || 'Staff',
        };
        await setDoc(doc(fb.db, 'staffLinks', uid), {
          ...link,
          updatedAt: serverTimestamp(),
        });

        const next = sessionFromDirectory(uid, entry, lookupKey);
        await applySession(next);
      } catch (error) {
        if (fb.auth.currentUser) await fbSignOut(fb.auth).catch(() => undefined);
        await clearStoredSession();
        throw new Error(friendlyError(error));
      } finally {
        busyRef.current = false;
      }
    },
    [applySession],
  );

  const signOut = useCallback(async () => {
    const fb = getFirebase();
    if (fb) {
      busyRef.current = true;
      try {
        await fbSignOut(fb.auth);
      } catch {
        // Local state is still cleared below.
      } finally {
        busyRef.current = false;
      }
    }
    await applySession(null);
  }, [applySession]);

  const updateSessionProfile = useCallback(async (profile: OwnerProfile) => {
    const current = sessionRef.current;
    if (!current || current.mode !== 'owner') return;
    const next: OwnerSession = { ...current, profile };
    sessionRef.current = next;
    setSession(next);
    await writeStoredSession(next);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      loading,
      cloudEnabled: isFirebaseConfigured,
      signInOwner,
      signInStaff,
      signOut,
      updateSessionProfile,
    }),
    [session, loading, signInOwner, signInStaff, signOut, updateSessionProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
