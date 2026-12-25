import { AVATAR_SWATCHES } from '@/theme';
import type {
  AdvanceEntry,
  AttendanceCode,
  CashPayment,
  HistoryScope,
  MonthlyAttendance,
  PaymentFilterMode,
  PaymentMode,
  StaffMember,
} from '@/types/khata';
import {
  cycleBounds,
  cycleHalfKey,
  cycleMonthKey,
  getDaysInMonth,
  getMonthKey,
  parseMonthKey,
  type Cycle,
} from './keys';

/** EXACT WAGE FORMULA (half-up integer rounding for odd daily wage). */
export function computeGrossWage(fullDays: number, halfDays: number, dailyRate: number): number {
  const totalHalves = fullDays * 2 + halfDays;
  return Math.floor((totalHalves * dailyRate + 1) / 2);
}

/** EXACT BALANCE FORMULA ("Baki"). */
export function computeSummary(
  grossWage: number,
  advanceTaken: number,
  advanceRepaid: number,
  cashPaid: number,
  bankPaid: number,
) {
  const netAfterAdvance = grossWage - advanceTaken + advanceRepaid;
  const totalPaid = cashPaid + bankPaid;
  const remainingPayable = netAfterAdvance - totalPaid; // Baki
  return { netAfterAdvance, totalPaid, remainingPayable };
}

/** INDIAN RUPEE FORMATTER (₹1,25,000). */
export function formatINR(amount: number, showPlus = false): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  const formatted = Math.abs(rounded).toLocaleString('en-IN', { maximumFractionDigits: 0 });
  if (rounded < 0) return `-₹${formatted}`;
  if (showPlus && rounded > 0) return `+₹${formatted}`;
  return `₹${formatted}`;
}

export interface AttendanceCounts {
  full: number;
  half: number;
  absent: number;
  marked: number;
  totalHalves: number;
  equivalentDays: number;
}

export function countAttendance(
  days: Record<string, AttendanceCode> | undefined,
  fromDay?: number,
  toDay?: number,
): AttendanceCounts {
  let full = 0;
  let half = 0;
  let absent = 0;
  if (days) {
    if (fromDay === undefined || toDay === undefined) {
      Object.keys(days).forEach((key) => {
        const value = days[key];
        if (value === 'P') full += 1;
        else if (value === 'H') half += 1;
        else if (value === 'A') absent += 1;
      });
    } else {
      for (let day = fromDay; day <= toDay; day += 1) {
        const value = days[String(day)];
        if (value === 'P') full += 1;
        else if (value === 'H') half += 1;
        else if (value === 'A') absent += 1;
      }
    }
  }
  const totalHalves = full * 2 + half;
  return {
    full,
    half,
    absent,
    marked: full + half + absent,
    totalHalves,
    equivalentDays: totalHalves / 2,
  };
}

export function formatEquivalentDays(totalHalves: number): string {
  const days = totalHalves / 2;
  return Number.isInteger(days) ? String(days) : days.toFixed(1);
}

export function getAttendanceDoc(
  attendance: MonthlyAttendance[],
  staffId: string,
  monthKey: string,
): MonthlyAttendance | undefined {
  return attendance.find((item) => item.staffId === staffId && item.monthKey === monthKey);
}

export function getDayMark(
  attendance: MonthlyAttendance[],
  staffId: string,
  monthKey: string,
  day: number,
): AttendanceCode | undefined {
  return getAttendanceDoc(attendance, staffId, monthKey)?.days?.[String(day)];
}

export interface Settlement {
  full: number;
  half: number;
  absent: number;
  totalHalves: number;
  equivalentDays: number;
  gross: number;
  taken: number;
  repaid: number;
  cash: number;
  bank: number;
  netAfterAdvance: number;
  totalPaid: number;
  baki: number;
}

function sumAmounts<T extends { amount: number }>(entries: T[]): number {
  return entries.reduce((total, entry) => total + (Number(entry.amount) || 0), 0);
}

/**
 * Settlement for one staff member.
 * PART  → current cycle's attendance days and entries tagged with cycleHalfKey.
 * MONTH → every day in the month and every entry tagged with monthKey.
 * ALL   → every attendance month on record and every entry for the staff member.
 */
export function computeStaffSettlement(
  staff: StaffMember,
  attendance: MonthlyAttendance[],
  advances: AdvanceEntry[],
  payments: CashPayment[],
  cycle: Cycle,
  scope: HistoryScope,
): Settlement {
  let full = 0;
  let half = 0;
  let absent = 0;
  let gross = 0;
  let scopedAdvances: AdvanceEntry[] = [];
  let scopedPayments: CashPayment[] = [];

  if (scope === 'ALL') {
    attendance
      .filter((doc) => doc.staffId === staff.id)
      .forEach((doc) => {
        const counts = countAttendance(doc.days);
        full += counts.full;
        half += counts.half;
        absent += counts.absent;
        gross += computeGrossWage(counts.full, counts.half, staff.dailyRate);
      });
    scopedAdvances = advances.filter((entry) => entry.staffId === staff.id);
    scopedPayments = payments.filter((entry) => entry.staffId === staff.id);
  } else {
    const monthKey = cycleMonthKey(cycle);
    const doc = getAttendanceDoc(attendance, staff.id, monthKey);
    const bounds = cycleBounds(cycle);
    const fromDay = scope === 'PART' ? bounds.fromDay : 1;
    const toDay = scope === 'PART' ? bounds.toDay : bounds.daysInMonth;
    const counts = countAttendance(doc?.days, fromDay, toDay);
    full = counts.full;
    half = counts.half;
    absent = counts.absent;
    gross = computeGrossWage(full, half, staff.dailyRate);
    if (scope === 'PART') {
      const halfKey = cycleHalfKey(cycle);
      scopedAdvances = advances.filter(
        (entry) => entry.staffId === staff.id && entry.halfKey === halfKey,
      );
      scopedPayments = payments.filter(
        (entry) => entry.staffId === staff.id && entry.halfKey === halfKey,
      );
    } else {
      scopedAdvances = advances.filter(
        (entry) => entry.staffId === staff.id && entry.monthKey === monthKey,
      );
      scopedPayments = payments.filter(
        (entry) => entry.staffId === staff.id && entry.monthKey === monthKey,
      );
    }
  }

  const taken = sumAmounts(scopedAdvances.filter((entry) => entry.type === 'TAKEN'));
  const repaid = sumAmounts(scopedAdvances.filter((entry) => entry.type === 'REPAID'));
  const cash = sumAmounts(scopedPayments.filter((entry) => entry.mode === 'CASH'));
  const bank = sumAmounts(scopedPayments.filter((entry) => entry.mode === 'BANK'));
  const summary = computeSummary(gross, taken, repaid, cash, bank);
  const totalHalves = full * 2 + half;

  return {
    full,
    half,
    absent,
    totalHalves,
    equivalentDays: totalHalves / 2,
    gross,
    taken,
    repaid,
    cash,
    bank,
    netAfterAdvance: summary.netAfterAdvance,
    totalPaid: summary.totalPaid,
    baki: summary.remainingPayable,
  };
}

export function emptySettlement(): Settlement {
  return {
    full: 0,
    half: 0,
    absent: 0,
    totalHalves: 0,
    equivalentDays: 0,
    gross: 0,
    taken: 0,
    repaid: 0,
    cash: 0,
    bank: 0,
    netAfterAdvance: 0,
    totalPaid: 0,
    baki: 0,
  };
}

export function addSettlement(target: Settlement, value: Settlement): Settlement {
  return {
    full: target.full + value.full,
    half: target.half + value.half,
    absent: target.absent + value.absent,
    totalHalves: target.totalHalves + value.totalHalves,
    equivalentDays: (target.totalHalves + value.totalHalves) / 2,
    gross: target.gross + value.gross,
    taken: target.taken + value.taken,
    repaid: target.repaid + value.repaid,
    cash: target.cash + value.cash,
    bank: target.bank + value.bank,
    netAfterAdvance: target.netAfterAdvance + value.netAfterAdvance,
    totalPaid: target.totalPaid + value.totalPaid,
    baki: target.baki + value.baki,
  };
}

export function computeTotals(
  staff: StaffMember[],
  attendance: MonthlyAttendance[],
  advances: AdvanceEntry[],
  payments: CashPayment[],
  cycle: Cycle,
  scope: HistoryScope = 'PART',
): Settlement {
  return staff.reduce(
    (total, member) =>
      addSettlement(
        total,
        computeStaffSettlement(member, attendance, advances, payments, cycle, scope),
      ),
    emptySettlement(),
  );
}

export function advancesForScope(
  advances: AdvanceEntry[],
  cycle: Cycle,
  scope: HistoryScope,
): AdvanceEntry[] {
  if (scope === 'ALL') return advances;
  if (scope === 'MONTH') {
    const monthKey = cycleMonthKey(cycle);
    return advances.filter((entry) => entry.monthKey === monthKey);
  }
  const halfKey = cycleHalfKey(cycle);
  return advances.filter((entry) => entry.halfKey === halfKey);
}

export function paymentsForScope(
  payments: CashPayment[],
  cycle: Cycle,
  scope: HistoryScope,
  mode: PaymentFilterMode = 'ALL',
): CashPayment[] {
  const byMode =
    mode === 'ALL' ? payments : payments.filter((entry) => entry.mode === (mode as PaymentMode));
  if (scope === 'ALL') return byMode;
  if (scope === 'MONTH') {
    const monthKey = cycleMonthKey(cycle);
    return byMode.filter((entry) => entry.monthKey === monthKey);
  }
  const halfKey = cycleHalfKey(cycle);
  return byMode.filter((entry) => entry.halfKey === halfKey);
}

export function sortByDateDesc<T extends { dateKey: string; id: string }>(entries: T[]): T[] {
  return [...entries].sort((a, b) => {
    if (a.dateKey !== b.dateKey) return a.dateKey < b.dateKey ? 1 : -1;
    return a.id < b.id ? 1 : -1;
  });
}

export function sortStaff(staff: StaffMember[]): StaffMember[] {
  return [...staff].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function formatMonthTitle(year: number, monthIndex: number): string {
  return `${MONTH_NAMES[monthIndex]} ${year}`;
}

export function formatShortMonth(monthIndex: number): string {
  return (MONTH_SHORT[monthIndex] || '').toUpperCase();
}

export function getWeekdayShort(year: number, monthIndex: number, day: number): string {
  return WEEKDAY_SHORT[new Date(year, monthIndex, day).getDay()] || '';
}

/** "2026-12-05" → "05 Dec" */
export function formatDateShort(dateKey: string): string {
  const parts = (dateKey || '').split('-');
  const monthIndex = Math.max(0, Number(parts[1] || 1) - 1);
  const day = Number(parts[2] || 1);
  return `${String(day).padStart(2, '0')} ${MONTH_SHORT[monthIndex] || ''}`.trim();
}

export function rangeLabelForPart(part: 1 | 2, year: number, monthIndex: number): string {
  const daysInMonth = getDaysInMonth(year, monthIndex);
  return part === 1 ? `1 – 15` : `16 – ${daysInMonth}`;
}

export function partBounds(cycle: Cycle) {
  return cycleBounds(cycle);
}

/** All month keys that currently have any data plus the selected month. */
export function collectDataMonthKeys(
  attendance: MonthlyAttendance[],
  advances: AdvanceEntry[],
  payments: CashPayment[],
  extraMonthKey?: string,
): string[] {
  const set = new Set<string>();
  if (extraMonthKey) set.add(extraMonthKey);
  attendance.forEach((item) => set.add(item.monthKey));
  advances.forEach((item) => set.add(item.monthKey));
  payments.forEach((item) => set.add(item.monthKey));
  return Array.from(set).sort();
}

/** Month keys referenced by historical entries / attendance for a lookup. */
export function monthLabelFromKey(monthKey: string): string {
  const { year, monthIndex } = parseMonthKey(monthKey);
  return formatMonthTitle(year, monthIndex);
}

export function monthKeyFromParts(year: number, monthIndex: number): string {
  return getMonthKey(year, monthIndex);
}

/** Java/Kotlin-compatible 32-bit string hash used for deterministic avatar swatches. */
export function javaStringHash(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (Math.imul(31, hash) + value.charCodeAt(i)) | 0;
  }
  return hash;
}

export function avatarSwatchForName(name: string): { fg: string; bg: string } {
  const trimmed = (name || '').trim();
  const index = Math.abs(javaStringHash(trimmed)) % AVATAR_SWATCHES.length;
  return AVATAR_SWATCHES[index];
}

export function initialsForName(name: string): string {
  const words = (name || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'ST';
  if (words.length >= 2) {
    return `${Array.from(words[0])[0] || ''}${Array.from(words[1])[0] || ''}`.toUpperCase();
  }
  return Array.from(words[0]).slice(0, 2).join('').toUpperCase() || 'ST';
}

export function bakiTone(baki: number, colors: { absentFg: string; primary: string }): string {
  return baki < 0 ? colors.absentFg : colors.primary;
}

export function sanitizeDigits(raw: string, maxLength: number): string {
  return (raw || '').replace(/\D/g, '').slice(0, maxLength);
}
