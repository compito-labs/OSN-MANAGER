export type Lang = 'ar' | 'fr';
export type Theme = 'light' | 'dark' | 'system';
export type Gender = 'male' | 'female';
export type TraineeStatus = 'active' | 'archived';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
export type PaymentMethod = 'cash' | 'transfer' | 'other';
export type TFn = (key: string) => string;

export const ATTENDANCE_STATUSES: AttendanceStatus[] = ['present', 'absent', 'late', 'excused'];
export const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'transfer', 'other'];

export interface Category {
  id: string;
  code: string; // e.g. U09
  birthYearFrom: number;
  birthYearTo: number;
  monthlyFee: number;
  active: boolean;
}

export interface Trainee {
  id: string;
  regNumber: string; // OSN-2026-0001
  fullName: string;
  birthDate: string; // YYYY-MM-DD
  gender: Gender;
  parentName: string;
  parentPhone: string;
  phone: string;
  categoryId: string;
  monthlyFee?: number; // optional per-trainee override
  photo?: string; // resized JPEG data URL
  status: TraineeStatus;
  joinDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceRecord {
  id: string; // `${date}_${traineeId}` -> one record per trainee per day
  date: string;
  traineeId: string;
  categoryId: string;
  status: AttendanceStatus;
  note?: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  traineeId: string;
  month: string; // YYYY-MM the payment is applied to
  amount: number;
  paidAt: string; // YYYY-MM-DD
  method: PaymentMethod;
  note?: string;
}

export interface Activity {
  id: string;
  at: string;
  type: string;
  text: string;
}

export interface Settings {
  academyName: string;
  season: string;
  seasonStart: string;
  seasonEnd: string;
  defaultMonthlyFee: number;
  currency: string;
  lang: Lang;
  theme: Theme;
}

export interface KV<T = unknown> {
  id: string;
  value: T;
}
