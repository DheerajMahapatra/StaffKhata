export type MonthHalf = 'FIRST' | 'SECOND'; // suffix: 'H1' | 'H2', label: 'Part 1' | 'Part 2'
export type AttendanceCode = 'P' | 'H' | 'A';
export type AdvanceType = 'TAKEN' | 'REPAID';
export type PaymentMode = 'CASH' | 'BANK';

export interface OwnerProfile {
  shopCode: string;
  shopName: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  phone: string;
  dailyRate: number;
  active: boolean;
}

export interface MonthlyAttendance {
  id: string;
  staffId: string;
  monthKey: string;
  days: Record<string, AttendanceCode>;
}

export interface AdvanceEntry {
  id: string;
  staffId: string;
  monthKey: string;
  halfKey: string;
  dateKey: string;
  type: AdvanceType;
  amount: number;
  reason: string;
}

export interface CashPayment {
  id: string;
  staffId: string;
  monthKey: string;
  halfKey: string;
  dateKey: string;
  mode: PaymentMode;
  amount: number;
  note: string;
}

export interface StaffInput {
  name: string;
  role: string;
  phone: string;
  dailyRate: number;
}

export interface AdvanceInput {
  staffId: string;
  monthKey: string;
  halfKey: string;
  dateKey: string;
  type: AdvanceType;
  amount: number;
  reason: string;
}

export interface PaymentInput {
  staffId: string;
  monthKey: string;
  halfKey: string;
  dateKey: string;
  mode: PaymentMode;
  amount: number;
  note: string;
}

export interface OwnerData {
  profile: OwnerProfile;
  staff: StaffMember[];
  attendance: MonthlyAttendance[];
  advances: AdvanceEntry[];
  payments: CashPayment[];
}

export type HistoryScope = 'PART' | 'MONTH' | 'ALL';
export type PaymentFilterMode = 'ALL' | 'CASH' | 'BANK';

/** Full copy of a month that the owner publishes for the read-only staff portal. */
export interface StaffMonthSnapshot {
  lookupKey: string;
  shopCode: string;
  shopName: string;
  staffId: string;
  staffName: string;
  role: string;
  phone: string;
  dailyRate: number;
  monthKey: string;
  days: Record<string, AttendanceCode>;
  advances: AdvanceEntry[];
  payments: CashPayment[];
  updatedAt?: any;
}

/** Read-only profile the staff portal is allowed to display. */
export interface StaffDirectoryEntry {
  lookupKey: string;
  shopCode: string;
  shopName: string;
  staffId: string;
  staffName: string;
  role: string;
  phone: string;
  dailyRate: number;
  active: boolean;
  boundUid?: string | null;
  lastLoginAt?: any;
  updatedAt?: any;
}

export interface StaffLinkRecord {
  lookupKey: string;
  shopCode: string;
  phone: string;
  staffName: string;
}

export interface StaffPortalProfile {
  staffId: string;
  name: string;
  role: string;
  phone: string;
  dailyRate: number;
  shopCode: string;
  shopName: string;
}
