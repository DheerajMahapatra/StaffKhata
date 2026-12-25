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
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
  type WriteBatch,
} from 'firebase/firestore';
import { getFirebase } from '@/firebase/client';
import { friendlyError } from '@/firebase/errors';
import { useAuth } from '@/providers/AuthProvider';
import {
  readShop,
  renameLocalShop,
  restoreAllLocalStaffLogins,
  restoreLocalStaffLogin,
  revokeLocalStaffLogin,
  subscribeShop,
  writeShop,
} from '@/storage/localStore';
import type {
  AdvanceEntry,
  AdvanceInput,
  CashPayment,
  MonthlyAttendance,
  OwnerData,
  OwnerProfile,
  PaymentInput,
  StaffDirectoryEntry,
  StaffInput,
  StaffMember,
  StaffMonthSnapshot,
} from '@/types/khata';
import { collectDataMonthKeys, getAttendanceDoc } from '@/utils/khata';
import {
  digitsOnly,
  getHalfKey,
  isValidPhoneInput,
  isValidShopCode,
  makeLookupKey,
  normalizePhone,
  normalizeShopCode,
} from '@/utils/keys';

export interface SyncResult {
  staffCount: number;
  snapshotCount: number;
  monthCount: number;
  skipped: number;
}

interface OwnerDataContextValue {
  data: OwnerData;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  saveStaff: (input: StaffInput, existingId?: string) => Promise<string>;
  deleteStaff: (staffId: string) => Promise<void>;
  updateProfile: (input: { shopCode: string; shopName: string }) => Promise<void>;
  setAttendanceDay: (
    staffId: string,
    monthKey: string,
    day: number,
    code: 'P' | 'H' | 'A' | null,
  ) => Promise<void>;
  markAllPresent: (monthKey: string, day: number) => Promise<void>;
  saveAdvance: (input: AdvanceInput, existingId?: string) => Promise<void>;
  savePayment: (input: PaymentInput, existingId?: string) => Promise<void>;
  deleteAdvance: (id: string) => Promise<void>;
  deletePayment: (id: string) => Promise<void>;
  syncStaffViews: (currentMonthKey?: string) => Promise<SyncResult>;
  resetStaffLogin: (staff: StaffMember) => Promise<void>;
}

const OwnerDataContext = createContext<OwnerDataContextValue | null>(null);

function emptyData(profile: OwnerProfile): OwnerData {
  return { profile, staff: [], attendance: [], advances: [], payments: [] };
}

function makeLocalId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeProfile(raw: any, fallback: OwnerProfile): OwnerProfile {
  return {
    shopCode: normalizeShopCode(raw?.shopCode || fallback.shopCode),
    shopName: String(raw?.shopName || fallback.shopName || 'My Shop').slice(0, 60),
    createdAt: raw?.createdAt ?? fallback.createdAt,
    updatedAt: raw?.updatedAt ?? fallback.updatedAt,
  };
}

function mapStaff(id: string, raw: any): StaffMember {
  return {
    id,
    name: String(raw?.name || 'Staff').slice(0, 60),
    role: String(raw?.role || '').slice(0, 40),
    phone: String(raw?.phone || ''),
    dailyRate: Math.max(0, Number(raw?.dailyRate) || 0),
    active: raw?.active !== false,
  };
}

function mapAttendance(id: string, raw: any): MonthlyAttendance {
  const days: Record<string, 'P' | 'H' | 'A'> = {};
  if (raw?.days && typeof raw.days === 'object') {
    Object.keys(raw.days).forEach((key) => {
      const value = raw.days[key];
      if (value === 'P' || value === 'H' || value === 'A') days[key] = value;
    });
  }
  return {
    id,
    staffId: String(raw?.staffId || ''),
    monthKey: String(raw?.monthKey || ''),
    days,
  };
}

function mapAdvance(id: string, raw: any): AdvanceEntry {
  return {
    id,
    staffId: String(raw?.staffId || ''),
    monthKey: String(raw?.monthKey || ''),
    halfKey: String(raw?.halfKey || ''),
    dateKey: String(raw?.dateKey || ''),
    type: raw?.type === 'REPAID' ? 'REPAID' : 'TAKEN',
    amount: Number(raw?.amount) || 0,
    reason: String(raw?.reason || ''),
  };
}

function mapPayment(id: string, raw: any): CashPayment {
  return {
    id,
    staffId: String(raw?.staffId || ''),
    monthKey: String(raw?.monthKey || ''),
    halfKey: String(raw?.halfKey || ''),
    dateKey: String(raw?.dateKey || ''),
    mode: raw?.mode === 'BANK' ? 'BANK' : 'CASH',
    amount: Number(raw?.amount) || 0,
    note: String(raw?.note || ''),
  };
}

function sortedStaff(list: StaffMember[]): StaffMember[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

type WriteOp = (batch: WriteBatch) => void;

/**
 * Firestore evaluates security rules per operation and caps document access
 * calls (exists/get/getAfter) at 20 for an entire batched write. Rules on the
 * published staffDirectory tree need 2 calls per operation (owner profile
 * lookup + shop-code check), so remote directory/snapshot batches stay at 8
 * operations (16 calls). Owner-private writes use 0 access calls and can use
 * the larger Firestore batch limit.
 */
const OWN_BATCH_SIZE = 400;
const DIRECTORY_BATCH_SIZE = 8;

async function commitOps(
  db: Firestore,
  ops: WriteOp[],
  batchSize: number = OWN_BATCH_SIZE,
): Promise<void> {
  for (let i = 0; i < ops.length; i += batchSize) {
    const batch = writeBatch(db);
    ops.slice(i, i + batchSize).forEach((op) => op(batch));
    await batch.commit();
  }
}

async function removeStaffDirectoryRemote(
  db: Firestore,
  lookupKey: string,
  ownerShopCode: string,
): Promise<void> {
  // Never allow one shop's owner to remove another shop's published login.
  if (!lookupKey.startsWith(`${ownerShopCode}_`)) return;
  const dirRef = doc(db, 'staffDirectory', lookupKey);
  const monthsSnap = await getDocs(collection(db, 'staffDirectory', lookupKey, 'months'));
  const ops: WriteOp[] = monthsSnap.docs.map((monthDoc) => (batch) => {
    batch.delete(monthDoc.ref);
  });
  await commitOps(db, ops, DIRECTORY_BATCH_SIZE);
  await deleteDoc(dirRef);
}

export function OwnerDataProvider({ children }: { children: React.ReactNode }) {
  const { session, updateSessionProfile } = useAuth();
  const ownerSession = session && session.mode === 'owner' ? session : null;
  const backend = ownerSession?.backend ?? null;
  const uid = ownerSession?.uid ?? '';
  const shopCode = ownerSession?.profile.shopCode ?? '';

  const fallbackProfile: OwnerProfile = useMemo(
    () =>
      ownerSession?.profile ?? {
        shopCode: 'SHOP',
        shopName: 'My Shop',
      },
    [ownerSession?.profile],
  );

  const [data, setData] = useState<OwnerData>(() => emptyData(fallbackProfile));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const dataRef = useRef<OwnerData>(data);

  const applyData = useCallback((updater: (previous: OwnerData) => OwnerData) => {
    setData((previous) => {
      const next = updater(previous);
      dataRef.current = next;
      return next;
    });
  }, []);

  const replaceData = useCallback((next: OwnerData) => {
    dataRef.current = next;
    setData(next);
  }, []);

  /* ---------------------------------------------------------------- */
  /* Loading / realtime subscriptions                                  */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    if (!ownerSession) {
      setLoading(false);
      return () => undefined;
    }

    let active = true;
    setLoading(true);
    setError(null);
    const seed = emptyData(fallbackProfile);
    dataRef.current = seed;
    setData(seed);

    if (ownerSession.backend === 'local') {
      const unsubscribe = subscribeShop(shopCode, (loaded) => {
        if (!active) return;
        dataRef.current = loaded;
        setData(loaded);
        setLoading(false);
      });
      return () => {
        active = false;
        unsubscribe();
      };
    }

    const fb = getFirebase();
    if (!fb) {
      setError('Firebase is not configured.');
      setLoading(false);
      return () => undefined;
    }

    const db = fb.db;
    setLoading(true);
    const onError = (err: unknown) => {
      if (!active) return;
      setError(friendlyError(err));
      setLoading(false);
    };

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!active) return;
        if (snap.exists()) {
          const profile = normalizeProfile(snap.data(), fallbackProfile);
          applyData((previous) => ({ ...previous, profile }));
        }
        setLoading(false);
      },
      onError,
    );

    const unsubStaff = onSnapshot(
      collection(db, 'users', uid, 'staff'),
      (snap) => {
        if (!active) return;
        const staff = sortedStaff(snap.docs.map((item) => mapStaff(item.id, item.data())));
        applyData((previous) => ({ ...previous, staff }));
        setLoading(false);
      },
      onError,
    );

    const unsubAttendance = onSnapshot(
      collection(db, 'users', uid, 'attendance'),
      (snap) => {
        if (!active) return;
        const attendance = snap.docs.map((item) => mapAttendance(item.id, item.data()));
        applyData((previous) => ({ ...previous, attendance }));
        setLoading(false);
      },
      onError,
    );

    const unsubAdvances = onSnapshot(
      collection(db, 'users', uid, 'advances'),
      (snap) => {
        if (!active) return;
        const advances = snap.docs.map((item) => mapAdvance(item.id, item.data()));
        applyData((previous) => ({ ...previous, advances }));
        setLoading(false);
      },
      onError,
    );

    const unsubPayments = onSnapshot(
      collection(db, 'users', uid, 'payments'),
      (snap) => {
        if (!active) return;
        const payments = snap.docs.map((item) => mapPayment(item.id, item.data()));
        applyData((previous) => ({ ...previous, payments }));
        setLoading(false);
      },
      onError,
    );

    return () => {
      active = false;
      unsubProfile();
      unsubStaff();
      unsubAttendance();
      unsubAdvances();
      unsubPayments();
    };
    // Intentionally keyed by the owner identity — not by profile object identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerSession?.uid, ownerSession?.backend, shopCode, applyData]);

  const requireOwner = useCallback(() => {
    if (!ownerSession) throw new Error('Owner session is not available.');
    return ownerSession;
  }, [ownerSession]);

  /* ---------------------------------------------------------------- */
  /* Staff                                                             */
  /* ---------------------------------------------------------------- */

  const saveStaff = useCallback(
    async (input: StaffInput, existingId?: string): Promise<string> => {
      const currentSession = requireOwner();
      const name = input.name.trim();
      const role = input.role.trim();
      const rawPhone = input.phone.trim();
      const dailyRate = Math.round(Number(input.dailyRate));
      if (name.length < 1 || name.length > 60) throw new Error('Staff name must be 1–60 characters.');
      if (!isValidPhoneInput(rawPhone)) throw new Error('Phone must have 7–15 digits (or stay empty).');
      if (!Number.isFinite(dailyRate) || dailyRate < 1 || dailyRate > 100000) {
        throw new Error('Daily rate must be between ₹1 and ₹1,00,000.');
      }
      if (role.length > 40) throw new Error('Role can be at most 40 characters.');
      const phone = normalizePhone(rawPhone);

      const fields: StaffInput = { name, role, phone, dailyRate };
      const current = dataRef.current;

      if (currentSession.backend === 'local') {
        const code = current.profile.shopCode;
        let nextStaff: StaffMember[];
        let id: string;
        if (existingId) {
          id = existingId;
          nextStaff = current.staff.map((member) =>
            member.id === existingId ? { ...member, ...fields, active: true } : member,
          );
        } else {
          id = makeLocalId('staff');
          nextStaff = [...current.staff, { id, ...fields, active: true }];
        }
        const next: OwnerData = { ...current, staff: sortedStaff(nextStaff) };
        await writeShop(code, next);
        replaceData(next);
        await restoreLocalStaffLogin(code, id).catch(() => undefined);
        return id;
      }

      const fb = getFirebase();
      if (!fb) throw new Error('Firebase is not configured.');
      try {
        if (existingId) {
          const old = current.staff.find((member) => member.id === existingId);
          await updateDoc(doc(fb.db, 'users', currentSession.uid, 'staff', existingId), {
            ...fields,
            active: true,
          });
          if (old && normalizePhone(old.phone) !== phone) {
            const oldDigits = digitsOnly(old.phone);
            if (oldDigits.length >= 7) {
              const oldLookupKey = makeLookupKey(current.profile.shopCode, old.phone);
              await removeStaffDirectoryRemote(fb.db, oldLookupKey, current.profile.shopCode).catch(
                () => undefined,
              );
            }
          }
          return existingId;
        }
        const ref = doc(collection(fb.db, 'users', currentSession.uid, 'staff'));
        await setDoc(ref, { ...fields, active: true });
        return ref.id;
      } catch (err) {
        throw new Error(friendlyError(err));
      }
    },
    [requireOwner, replaceData],
  );

  const deleteStaff = useCallback(
    async (staffId: string): Promise<void> => {
      const currentSession = requireOwner();
      const current = dataRef.current;
      const staff = current.staff.find((member) => member.id === staffId);
      if (currentSession.backend === 'local') {
        const code = current.profile.shopCode;
        const next: OwnerData = {
          ...current,
          staff: current.staff.filter((member) => member.id !== staffId),
          attendance: current.attendance.filter((item) => item.staffId !== staffId),
          advances: current.advances.filter((item) => item.staffId !== staffId),
          payments: current.payments.filter((item) => item.staffId !== staffId),
        };
        await writeShop(code, next);
        replaceData(next);
        await restoreLocalStaffLogin(code, staffId).catch(() => undefined);
        return;
      }

      const fb = getFirebase();
      if (!fb) throw new Error('Firebase is not configured.');
      try {
        const ops: WriteOp[] = [
          (batch) => {
            batch.delete(doc(fb.db, 'users', currentSession.uid, 'staff', staffId));
          },
        ];
        current.attendance
          .filter((item) => item.staffId === staffId)
          .forEach((item) => {
            ops.push((batch) => {
              batch.delete(doc(fb.db, 'users', currentSession.uid, 'attendance', item.id));
            });
          });
        current.advances
          .filter((item) => item.staffId === staffId)
          .forEach((item) => {
            ops.push((batch) => {
              batch.delete(doc(fb.db, 'users', currentSession.uid, 'advances', item.id));
            });
          });
        current.payments
          .filter((item) => item.staffId === staffId)
          .forEach((item) => {
            ops.push((batch) => {
              batch.delete(doc(fb.db, 'users', currentSession.uid, 'payments', item.id));
            });
          });
        await commitOps(fb.db, ops);
        if (staff && digitsOnly(staff.phone).length >= 7) {
          const lookupKey = makeLookupKey(current.profile.shopCode, staff.phone);
          await removeStaffDirectoryRemote(fb.db, lookupKey, current.profile.shopCode).catch(
            () => undefined,
          );
        }
      } catch (err) {
        throw new Error(friendlyError(err));
      }
    },
    [requireOwner, replaceData],
  );

  /* ---------------------------------------------------------------- */
  /* Shop profile                                                      */
  /* ---------------------------------------------------------------- */

  const updateProfile = useCallback(
    async (input: { shopCode: string; shopName: string }): Promise<void> => {
      const currentSession = requireOwner();
      const nextCode = normalizeShopCode(input.shopCode);
      const nextName = (input.shopName.trim() || 'My Shop').slice(0, 60);
      if (!isValidShopCode(nextCode)) throw new Error('Shop code must be 4–10 uppercase letters or numbers.');
      const current = dataRef.current;
      const oldCode = current.profile.shopCode;

      if (currentSession.backend === 'local') {
        const nextProfile: OwnerProfile = {
          ...current.profile,
          shopCode: nextCode,
          shopName: nextName,
          updatedAt: Date.now(),
        };
        const next: OwnerData = { ...current, profile: nextProfile };
        await renameLocalShop(oldCode, nextCode, next);
        replaceData(next);
        await updateSessionProfile(nextProfile);
        return;
      }

      if (nextCode !== oldCode) {
        throw new Error(
          'Shop code is permanent in Firebase mode so your owner login keeps working. You can still edit the shop name.',
        );
      }
      const fb = getFirebase();
      if (!fb) throw new Error('Firebase is not configured.');
      try {
        await updateDoc(doc(fb.db, 'users', currentSession.uid), {
          shopName: nextName,
          updatedAt: serverTimestamp(),
        });
        const nextProfile: OwnerProfile = { ...current.profile, shopName: nextName };
        replaceData({ ...current, profile: nextProfile });
        await updateSessionProfile(nextProfile);
      } catch (err) {
        throw new Error(friendlyError(err));
      }
    },
    [requireOwner, replaceData, updateSessionProfile],
  );

  /* ---------------------------------------------------------------- */
  /* Attendance                                                        */
  /* ---------------------------------------------------------------- */

  const setAttendanceDay = useCallback(
    async (
      staffId: string,
      monthKey: string,
      day: number,
      code: 'P' | 'H' | 'A' | null,
    ): Promise<void> => {
      const currentSession = requireOwner();
      if (day < 1 || day > 31) return;
      const current = dataRef.current;
      const id = `${staffId}_${monthKey}`;
      const existing = current.attendance.find((item) => item.id === id);

      if (currentSession.backend === 'local') {
        const days = { ...(existing?.days || {}) };
        if (code) days[String(day)] = code;
        else delete days[String(day)];
        const docNext: MonthlyAttendance = { id, staffId, monthKey, days };
        const nextAttendance = existing
          ? current.attendance.map((item) => (item.id === id ? docNext : item))
          : [...current.attendance, docNext];
        const next: OwnerData = { ...current, attendance: nextAttendance };
        await writeShop(current.profile.shopCode, next);
        replaceData(next);
        return;
      }

      const fb = getFirebase();
      if (!fb) throw new Error('Firebase is not configured.');
      try {
        const ref = doc(fb.db, 'users', currentSession.uid, 'attendance', id);
        if (code) {
          // `days` is merged as a nested map, so only the tapped day changes.
          await setDoc(
            ref,
            { id, staffId, monthKey, days: { [String(day)]: code } },
            { merge: true },
          );
        } else if (existing) {
          // Field-path delete keeps every other day's mark untouched.
          await updateDoc(ref, { [`days.${day}`]: deleteField() });
        }
      } catch (err) {
        throw new Error(friendlyError(err));
      }
    },
    [requireOwner, replaceData],
  );

  const markAllPresent = useCallback(
    async (monthKey: string, day: number): Promise<void> => {
      const currentSession = requireOwner();
      const current = dataRef.current;
      if (current.staff.length === 0) return;

      if (currentSession.backend === 'local') {
        const nextDocs = current.staff.map((member) => {
          const id = `${member.id}_${monthKey}`;
          const existing = current.attendance.find((item) => item.id === id);
          return {
            id,
            staffId: member.id,
            monthKey,
            days: { ...(existing?.days || {}), [String(day)]: 'P' as const },
          };
        });
        const ids = new Set(nextDocs.map((item) => item.id));
        const nextAttendance = [
          ...current.attendance.filter((item) => !ids.has(item.id)),
          ...nextDocs,
        ];
        const next: OwnerData = { ...current, attendance: nextAttendance };
        await writeShop(current.profile.shopCode, next);
        replaceData(next);
        return;
      }

      const fb = getFirebase();
      if (!fb) throw new Error('Firebase is not configured.');
      try {
        const ops: WriteOp[] = current.staff.map((member) => (batch) => {
          const id = `${member.id}_${monthKey}`;
          const ref = doc(fb.db, 'users', currentSession.uid, 'attendance', id);
          batch.set(
            ref,
            { id, staffId: member.id, monthKey, days: { [String(day)]: 'P' } },
            { merge: true },
          );
        });
        await commitOps(fb.db, ops);
      } catch (err) {
        throw new Error(friendlyError(err));
      }
    },
    [requireOwner, replaceData],
  );

  /* ---------------------------------------------------------------- */
  /* Advances                                                          */
  /* ---------------------------------------------------------------- */

  const validateAdvance = (input: AdvanceInput) => {
    if (!input.staffId) throw new Error('Select a staff member.');
    if (!input.dateKey || !input.monthKey || !input.halfKey) throw new Error('Choose a valid day.');
    if (input.type !== 'TAKEN' && input.type !== 'REPAID') throw new Error('Choose Liya or Jama.');
    const amount = Math.round(Number(input.amount));
    if (!Number.isFinite(amount) || amount < 1 || amount > 10000000) {
      throw new Error('Amount must be between ₹1 and ₹1,00,00,000.');
    }
    const reason = (input.reason || '').trim();
    if (!reason) throw new Error('Exact reason is required.');
    if (reason.length > 160) throw new Error('Reason can be at most 160 characters.');
    return { ...input, amount, reason };
  };

  const saveAdvance = useCallback(
    async (input: AdvanceInput, existingId?: string): Promise<void> => {
      const currentSession = requireOwner();
      const clean = validateAdvance(input);
      const current = dataRef.current;
      if (!current.staff.some((member) => member.id === clean.staffId)) {
        throw new Error('That staff member no longer exists.');
      }

      if (currentSession.backend === 'local') {
        const entry: AdvanceEntry = {
          ...clean,
          id: existingId || makeLocalId('adv'),
        };
        const next: OwnerData = {
          ...current,
          advances: existingId
            ? current.advances.map((item) => (item.id === existingId ? entry : item))
            : [...current.advances, entry],
        };
        await writeShop(current.profile.shopCode, next);
        replaceData(next);
        return;
      }

      const fb = getFirebase();
      if (!fb) throw new Error('Firebase is not configured.');
      try {
        if (existingId) {
          const ref = doc(fb.db, 'users', currentSession.uid, 'advances', existingId);
          await setDoc(ref, { ...clean, id: existingId }, { merge: false });
        } else {
          const ref = doc(collection(fb.db, 'users', currentSession.uid, 'advances'));
          await setDoc(ref, { ...clean, id: ref.id });
        }
      } catch (err) {
        throw new Error(friendlyError(err));
      }
    },
    [requireOwner, replaceData],
  );

  const deleteAdvance = useCallback(
    async (id: string): Promise<void> => {
      const currentSession = requireOwner();
      const current = dataRef.current;
      if (currentSession.backend === 'local') {
        const next: OwnerData = {
          ...current,
          advances: current.advances.filter((item) => item.id !== id),
        };
        await writeShop(current.profile.shopCode, next);
        replaceData(next);
        return;
      }
      const fb = getFirebase();
      if (!fb) throw new Error('Firebase is not configured.');
      try {
        await deleteDoc(doc(fb.db, 'users', currentSession.uid, 'advances', id));
      } catch (err) {
        throw new Error(friendlyError(err));
      }
    },
    [requireOwner, replaceData],
  );

  /* ---------------------------------------------------------------- */
  /* Payments                                                          */
  /* ---------------------------------------------------------------- */

  const validatePayment = (input: PaymentInput) => {
    if (!input.staffId) throw new Error('Select a staff member.');
    if (!input.dateKey || !input.monthKey || !input.halfKey) throw new Error('Choose a valid day.');
    if (input.mode !== 'CASH' && input.mode !== 'BANK') throw new Error('Choose Cash or Bank.');
    const amount = Math.round(Number(input.amount));
    if (!Number.isFinite(amount) || amount < 1 || amount > 10000000) {
      throw new Error('Amount must be between ₹1 and ₹1,00,00,000.');
    }
    const note = (input.note || '').trim();
    if (note.length > 120) throw new Error('Note can be at most 120 characters.');
    return { ...input, amount, note };
  };

  const savePayment = useCallback(
    async (input: PaymentInput, existingId?: string): Promise<void> => {
      const currentSession = requireOwner();
      const clean = validatePayment(input);
      const current = dataRef.current;
      if (!current.staff.some((member) => member.id === clean.staffId)) {
        throw new Error('That staff member no longer exists.');
      }

      if (currentSession.backend === 'local') {
        const entry: CashPayment = {
          ...clean,
          id: existingId || makeLocalId('pay'),
        };
        const next: OwnerData = {
          ...current,
          payments: existingId
            ? current.payments.map((item) => (item.id === existingId ? entry : item))
            : [...current.payments, entry],
        };
        await writeShop(current.profile.shopCode, next);
        replaceData(next);
        return;
      }

      const fb = getFirebase();
      if (!fb) throw new Error('Firebase is not configured.');
      try {
        if (existingId) {
          const ref = doc(fb.db, 'users', currentSession.uid, 'payments', existingId);
          await setDoc(ref, { ...clean, id: existingId }, { merge: false });
        } else {
          const ref = doc(collection(fb.db, 'users', currentSession.uid, 'payments'));
          await setDoc(ref, { ...clean, id: ref.id });
        }
      } catch (err) {
        throw new Error(friendlyError(err));
      }
    },
    [requireOwner, replaceData],
  );

  const deletePayment = useCallback(
    async (id: string): Promise<void> => {
      const currentSession = requireOwner();
      const current = dataRef.current;
      if (currentSession.backend === 'local') {
        const next: OwnerData = {
          ...current,
          payments: current.payments.filter((item) => item.id !== id),
        };
        await writeShop(current.profile.shopCode, next);
        replaceData(next);
        return;
      }
      const fb = getFirebase();
      if (!fb) throw new Error('Firebase is not configured.');
      try {
        await deleteDoc(doc(fb.db, 'users', currentSession.uid, 'payments', id));
      } catch (err) {
        throw new Error(friendlyError(err));
      }
    },
    [requireOwner, replaceData],
  );

  /* ---------------------------------------------------------------- */
  /* Staff portal sync                                                 */
  /* ---------------------------------------------------------------- */

  const syncStaffViews = useCallback(
    async (currentMonthKey?: string): Promise<SyncResult> => {
      const currentSession = requireOwner();
      const current = dataRef.current;
      const monthKeys = collectDataMonthKeys(
        current.attendance,
        current.advances,
        current.payments,
        currentMonthKey,
      );
      if (monthKeys.length === 0 && currentMonthKey) monthKeys.push(currentMonthKey);

      const eligible = current.staff.filter((member) => {
        const digits = digitsOnly(member.phone);
        return member.active !== false && digits.length >= 7 && digits.length <= 15;
      });
      const skipped = current.staff.length - eligible.length;

      if (currentSession.backend === 'local') {
        await restoreAllLocalStaffLogins(current.profile.shopCode);
        return {
          staffCount: eligible.length,
          snapshotCount: eligible.length * monthKeys.length,
          monthCount: monthKeys.length,
          skipped,
        };
      }

      const fb = getFirebase();
      if (!fb) throw new Error('Firebase is not configured.');
      const db = fb.db;
      const shopCodeNow = current.profile.shopCode;
      const shopName = current.profile.shopName;

      try {
        const ops: WriteOp[] = [];
        const seenKeys = new Set<string>();

        for (const member of eligible) {
          const lookupKey = makeLookupKey(shopCodeNow, member.phone);
          if (seenKeys.has(lookupKey)) continue;
          seenKeys.add(lookupKey);

          const dirRef = doc(db, 'staffDirectory', lookupKey);
          let existingBoundUid: string | null = null;
          let existingLastLoginAt: unknown = null;
          try {
            const existing = await getDoc(dirRef);
            if (existing.exists()) {
              const existingData = existing.data();
              existingBoundUid = existingData?.boundUid ?? null;
              existingLastLoginAt = existingData?.lastLoginAt ?? null;
            }
          } catch {
            existingBoundUid = null;
          }

          const entry: Omit<StaffDirectoryEntry, 'updatedAt'> = {
            lookupKey,
            shopCode: shopCodeNow,
            shopName,
            staffId: member.id,
            staffName: member.name,
            role: member.role || '',
            phone: normalizePhone(member.phone),
            dailyRate: member.dailyRate,
            active: true,
            boundUid: existingBoundUid,
            ...(existingLastLoginAt ? { lastLoginAt: existingLastLoginAt } : {}),
          };
          ops.push((batch) => {
            batch.set(dirRef, { ...entry, updatedAt: serverTimestamp() });
          });

          for (const monthKey of monthKeys) {
            const attendanceDoc = getAttendanceDoc(current.attendance, member.id, monthKey);
            const advances = current.advances
              .filter((item) => item.staffId === member.id && item.monthKey === monthKey)
              .slice(0, 200);
            const payments = current.payments
              .filter((item) => item.staffId === member.id && item.monthKey === monthKey)
              .slice(0, 200);
            const snapshot: Omit<StaffMonthSnapshot, 'updatedAt'> = {
              lookupKey,
              shopCode: shopCodeNow,
              shopName,
              staffId: member.id,
              staffName: member.name,
              role: member.role || '',
              phone: normalizePhone(member.phone),
              dailyRate: member.dailyRate,
              monthKey,
              days: { ...(attendanceDoc?.days || {}) },
              advances,
              payments,
            };
            const monthRef = doc(db, 'staffDirectory', lookupKey, 'months', monthKey);
            ops.push((batch) => {
              batch.set(monthRef, { ...snapshot, updatedAt: serverTimestamp() });
            });
          }
        }

        await commitOps(db, ops, DIRECTORY_BATCH_SIZE);
        return {
          staffCount: seenKeys.size,
          snapshotCount: seenKeys.size * monthKeys.length,
          monthCount: monthKeys.length,
          skipped,
        };
      } catch (err) {
        throw new Error(friendlyError(err));
      }
    },
    [requireOwner],
  );

  const resetStaffLogin = useCallback(
    async (staff: StaffMember): Promise<void> => {
      const currentSession = requireOwner();
      const current = dataRef.current;
      const digits = digitsOnly(staff.phone);
      if (digits.length < 7) throw new Error('Add a valid phone number before resetting the phone login.');
      if (currentSession.backend === 'local') {
        await revokeLocalStaffLogin(current.profile.shopCode, staff.id);
        return;
      }
      const fb = getFirebase();
      if (!fb) throw new Error('Firebase is not configured.');
      try {
        const lookupKey = makeLookupKey(current.profile.shopCode, staff.phone);
        await removeStaffDirectoryRemote(fb.db, lookupKey, current.profile.shopCode);
      } catch (err) {
        throw new Error(friendlyError(err));
      }
    },
    [requireOwner],
  );

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<OwnerDataContextValue>(
    () => ({
      data,
      loading,
      error,
      clearError,
      saveStaff,
      deleteStaff,
      updateProfile,
      setAttendanceDay,
      markAllPresent,
      saveAdvance,
      savePayment,
      deleteAdvance,
      deletePayment,
      syncStaffViews,
      resetStaffLogin,
    }),
    [
      data,
      loading,
      error,
      clearError,
      saveStaff,
      deleteStaff,
      updateProfile,
      setAttendanceDay,
      markAllPresent,
      saveAdvance,
      savePayment,
      deleteAdvance,
      deletePayment,
      syncStaffViews,
      resetStaffLogin,
    ],
  );

  return <OwnerDataContext.Provider value={value}>{children}</OwnerDataContext.Provider>;
}

export function useOwnerData(): OwnerDataContextValue {
  const ctx = useContext(OwnerDataContext);
  if (!ctx) throw new Error('useOwnerData must be used inside OwnerDataProvider');
  return ctx;
}

/** Used by the read-only staff portal in Local Demo mode. */
export async function readLocalStaffShop(shopCode: string): Promise<OwnerData> {
  return readShop(shopCode);
}
