/** Key + normalization helpers shared by local preview and Firestore mode. */

export const pad2 = (value: number): string => String(value).padStart(2, '0');

/** raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) */
export function normalizeShopCode(raw: string): string {
  return (raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
}

export function isValidShopCode(raw: string): boolean {
  const code = normalizeShopCode(raw);
  return code.length >= 4 && code.length <= 10;
}

export function digitsOnly(raw: string): string {
  return (raw || '').replace(/\D/g, '');
}

/** Raw phone passes when it is empty (optional field) or has 7–15 digits. */
export function isValidPhoneInput(raw: string): boolean {
  const digits = digitsOnly(raw);
  return digits.length === 0 || (digits.length >= 7 && digits.length <= 15);
}

/** Digits only, and take the last 10 digits when longer than 10. */
export function normalizePhone(raw: string): string {
  const digits = digitsOnly(raw);
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function makeLookupKey(shopCode: string, phone: string): string {
  return `${normalizeShopCode(shopCode)}_${normalizePhone(phone)}`;
}

export function usernameAuthSlug(username: string): string {
  return (username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
}

/** Section 7 mapping: ${username.toLowerCase().trim()}.${shopCode.toLowerCase()}@staffkhata.app */
export function ownerAuthEmail(username: string, shopCode: string): string {
  return `${usernameAuthSlug(username)}.${normalizeShopCode(shopCode).toLowerCase()}@staffkhata.app`;
}

/** Deterministic staff auth principal for the Shop Code + Phone sign-in flow. */
export function staffAuthEmail(shopCode: string, phone: string): string {
  return `staff.${normalizePhone(phone)}.${normalizeShopCode(shopCode).toLowerCase()}@staffkhata.app`;
}

/**
 * Client-side deterministic companion password for the phone-only staff login.
 * Owners can "Reset Phone Login" by removing the published staffDirectory doc.
 */
export function staffAuthPassword(shopCode: string, phone: string): string {
  return `Sk#${normalizeShopCode(shopCode)}#${normalizePhone(phone)}#07`;
}

export function getMonthKey(year: number, monthIndex: number): string {
  return `${year}-${pad2(monthIndex + 1)}`;
}

export function getDateKey(year: number, monthIndex: number, day: number): string {
  return `${getMonthKey(year, monthIndex)}-${pad2(day)}`;
}

export function parseMonthKey(monthKey: string): { year: number; monthIndex: number } {
  const [y, m] = monthKey.split('-');
  return { year: Number(y) || new Date().getFullYear(), monthIndex: Math.max(0, (Number(m) || 1) - 1) };
}

export function parseDateKey(dateKey: string): { year: number; monthIndex: number; day: number } {
  const [y, m, d] = dateKey.split('-');
  return {
    year: Number(y) || new Date().getFullYear(),
    monthIndex: Math.max(0, (Number(m) || 1) - 1),
    day: Number(d) || 1,
  };
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function getHalfKey(monthKey: string, part: 1 | 2): string {
  return `${monthKey}_H${part}`;
}

export function getPartFromHalfKey(halfKey: string): 1 | 2 {
  return halfKey.endsWith('_H2') ? 2 : 1;
}

export function getMonthKeyFromHalfKey(halfKey: string): string {
  return halfKey.replace(/_H[12]$/, '');
}

export type CyclePart = 1 | 2;

export interface Cycle {
  year: number;
  monthIndex: number;
  part: CyclePart;
}

export function cycleMonthKey(cycle: Cycle): string {
  return getMonthKey(cycle.year, cycle.monthIndex);
}

export function cycleHalfKey(cycle: Cycle): string {
  return getHalfKey(cycleMonthKey(cycle), cycle.part);
}

export function cycleBounds(cycle: Pick<Cycle, 'year' | 'monthIndex' | 'part'>): {
  daysInMonth: number;
  fromDay: number;
  toDay: number;
  days: number[];
} {
  const daysInMonth = getDaysInMonth(cycle.year, cycle.monthIndex);
  const fromDay = cycle.part === 1 ? 1 : 16;
  const toDay = cycle.part === 1 ? Math.min(15, daysInMonth) : daysInMonth;
  const days: number[] = [];
  for (let d = fromDay; d <= toDay; d += 1) days.push(d);
  return { daysInMonth, fromDay, toDay, days };
}

export function addMonths(cycle: Cycle, delta: number): Cycle {
  const date = new Date(cycle.year, cycle.monthIndex + delta, 1);
  return { ...cycle, year: date.getFullYear(), monthIndex: date.getMonth() };
}

export function currentCycle(now: Date = new Date()): Cycle {
  return {
    year: now.getFullYear(),
    monthIndex: now.getMonth(),
    part: now.getDate() <= 15 ? 1 : 2,
  };
}
