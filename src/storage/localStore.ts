import AsyncStorage from '@react-native-async-storage/async-storage';
import type { OwnerData } from '@/types/khata';
import { normalizeShopCode } from '@/utils/keys';

const SHOP_PREFIX = '@staffkhata/shop/v1/';
const OWNERS_KEY = '@staffkhata/local-owners/v1';
const SESSION_KEY = '@staffkhata/session/v1';
const REVOKED_PREFIX = '@staffkhata/revoked/v1/';

export interface LocalOwnerRecord {
  username: string;
  password: string;
}

export function emptyOwnerData(shopCode: string, shopName = 'My Shop'): OwnerData {
  return {
    profile: {
      shopCode: normalizeShopCode(shopCode),
      shopName: shopName || 'My Shop',
    },
    staff: [],
    attendance: [],
    advances: [],
    payments: [],
  };
}

/* ------------------------------------------------------------------ */
/* Local shop database (owner + read-only staff portal share it)       */
/* ------------------------------------------------------------------ */

const shopCache = new Map<string, OwnerData>();
const shopListeners = new Map<string, Set<(data: OwnerData) => void>>();

function shopKey(shopCode: string): string {
  return `${SHOP_PREFIX}${normalizeShopCode(shopCode)}`;
}

function normalizeLoadedData(raw: any, shopCode: string): OwnerData {
  return {
    profile: {
      shopCode: normalizeShopCode(raw?.profile?.shopCode || shopCode),
      shopName: raw?.profile?.shopName || 'My Shop',
      createdAt: raw?.profile?.createdAt,
      updatedAt: raw?.profile?.updatedAt,
    },
    staff: Array.isArray(raw?.staff) ? raw.staff : [],
    attendance: Array.isArray(raw?.attendance) ? raw.attendance : [],
    advances: Array.isArray(raw?.advances) ? raw.advances : [],
    payments: Array.isArray(raw?.payments) ? raw.payments : [],
  };
}

async function loadShopFromStorage(shopCode: string): Promise<OwnerData> {
  const code = normalizeShopCode(shopCode);
  const cached = shopCache.get(code);
  if (cached) return cached;
  const raw = await AsyncStorage.getItem(shopKey(code));
  let data: OwnerData;
  if (raw) {
    try {
      data = normalizeLoadedData(JSON.parse(raw), code);
    } catch {
      data = emptyOwnerData(code);
    }
  } else {
    data = emptyOwnerData(code);
  }
  shopCache.set(code, data);
  return data;
}

export async function readShop(shopCode: string): Promise<OwnerData> {
  const code = normalizeShopCode(shopCode);
  const data = await loadShopFromStorage(code);
  // Return a shallow clone so callers can keep immutable snapshots.
  return {
    ...data,
    profile: { ...data.profile },
    staff: [...data.staff],
    attendance: [...data.attendance],
    advances: [...data.advances],
    payments: [...data.payments],
  };
}

export async function shopExists(shopCode: string): Promise<boolean> {
  const code = normalizeShopCode(shopCode);
  if (shopCache.has(code)) return true;
  return (await AsyncStorage.getItem(shopKey(code))) !== null;
}

export async function writeShop(shopCode: string, data: OwnerData): Promise<void> {
  const code = normalizeShopCode(shopCode);
  shopCache.set(code, data);
  await AsyncStorage.setItem(shopKey(code), JSON.stringify(data));
  const listeners = shopListeners.get(code);
  listeners?.forEach((listener) => {
    try {
      listener(data);
    } catch {
      // A broken listener must never prevent persistence.
    }
  });
}

export function subscribeShop(shopCode: string, listener: (data: OwnerData) => void): () => void {
  const code = normalizeShopCode(shopCode);
  let active = true;
  let set = shopListeners.get(code);
  if (!set) {
    set = new Set();
    shopListeners.set(code, set);
  }
  set.add(listener);
  loadShopFromStorage(code).then((data) => {
    if (active) listener(data);
  });
  return () => {
    active = false;
    const current = shopListeners.get(code);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) shopListeners.delete(code);
  };
}

/** Used when the owner changes the shop code while in Local Demo mode. */
export async function renameLocalShop(
  oldCodeRaw: string,
  newCodeRaw: string,
  nextData: OwnerData,
): Promise<void> {
  const oldCode = normalizeShopCode(oldCodeRaw);
  const newCode = normalizeShopCode(newCodeRaw);
  const owners = await readLocalOwners();
  if (oldCode !== newCode) {
    if (await shopExists(newCode)) {
      throw new Error(`Shop code ${newCode} is already used by another shop on this device.`);
    }
    shopCache.delete(oldCode);
    await AsyncStorage.removeItem(shopKey(oldCode));
    if (owners[oldCode]) {
      owners[newCode] = owners[oldCode];
      delete owners[oldCode];
      await AsyncStorage.setItem(OWNERS_KEY, JSON.stringify(owners));
    }
    // Re-key revoked logins.
    const revokedRaw = await AsyncStorage.getItem(`${REVOKED_PREFIX}${oldCode}`);
    if (revokedRaw) {
      await AsyncStorage.setItem(`${REVOKED_PREFIX}${newCode}`, revokedRaw);
      await AsyncStorage.removeItem(`${REVOKED_PREFIX}${oldCode}`);
    }
  }
  await writeShop(newCode, nextData);
}

/* ------------------------------------------------------------------ */
/* Local owner credentials (demo gate only — not device security)      */
/* ------------------------------------------------------------------ */

export async function readLocalOwners(): Promise<Record<string, LocalOwnerRecord>> {
  const raw = await AsyncStorage.getItem(OWNERS_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function verifyOrRegisterLocalOwner(
  shopCodeRaw: string,
  username: string,
  password: string,
  shopName?: string,
): Promise<OwnerData> {
  const shopCode = normalizeShopCode(shopCodeRaw);
  const owners = await readLocalOwners();
  const existing = owners[shopCode];
  const cleanUsername = username.trim();
  if (existing) {
    const sameUser = existing.username.toLowerCase() === cleanUsername.toLowerCase();
    if (!sameUser || existing.password !== password) {
      throw new Error('Incorrect username or password for this shop code.');
    }
    return readShop(shopCode);
  }

  owners[shopCode] = { username: cleanUsername, password };
  await AsyncStorage.setItem(OWNERS_KEY, JSON.stringify(owners));

  const existed = await shopExists(shopCode);
  if (!existed) {
    const data = emptyOwnerData(shopCode, shopName || 'My Shop');
    await writeShop(shopCode, data);
    return data;
  }
  return readShop(shopCode);
}

/* ------------------------------------------------------------------ */
/* Demo staff-login revocation ("Reset Phone Login")                   */
/* ------------------------------------------------------------------ */

export async function readRevokedStaffIds(shopCodeRaw: string): Promise<string[]> {
  const raw = await AsyncStorage.getItem(`${REVOKED_PREFIX}${normalizeShopCode(shopCodeRaw)}`);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeRevokedStaffIds(shopCode: string, ids: string[]): Promise<void> {
  await AsyncStorage.setItem(`${REVOKED_PREFIX}${normalizeShopCode(shopCode)}`, JSON.stringify(ids));
}

export async function revokeLocalStaffLogin(shopCode: string, staffId: string): Promise<void> {
  const ids = await readRevokedStaffIds(shopCode);
  if (!ids.includes(staffId)) {
    await writeRevokedStaffIds(shopCode, [...ids, staffId]);
  }
}

export async function restoreLocalStaffLogin(shopCode: string, staffId: string): Promise<void> {
  const ids = await readRevokedStaffIds(shopCode);
  if (ids.includes(staffId)) {
    await writeRevokedStaffIds(
      shopCode,
      ids.filter((id) => id !== staffId),
    );
  }
}

export async function restoreAllLocalStaffLogins(shopCode: string): Promise<void> {
  await writeRevokedStaffIds(shopCode, []);
}

/* ------------------------------------------------------------------ */
/* Persisted session                                                   */
/* ------------------------------------------------------------------ */

export async function readStoredSession<T = unknown>(): Promise<T | null> {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function writeStoredSession(session: unknown): Promise<void> {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function clearStoredSession(): Promise<void> {
  await AsyncStorage.removeItem(SESSION_KEY);
}
