import type { Lang } from '../types';

export const pad = (n: number) => String(n).padStart(2, '0');

export function todayISO(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const monthKey = (iso: string) => iso.slice(0, 7);

export function isISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export const isMonthKey = (s: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

export function addMonths(key: string, n: number): string {
  const [y, m] = key.split('-').map(Number);
  const idx = y * 12 + (m - 1) + n;
  return `${Math.floor(idx / 12)}-${pad((idx % 12) + 1)}`;
}

export function endOfMonth(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${key}-${pad(new Date(y, m, 0).getDate())}`;
}

export function monthRange(from: string, to: string, cap = 120): string[] {
  const out: string[] = [];
  let k = from;
  while (k <= to && out.length < cap) {
    out.push(k);
    k = addMonths(k, 1);
  }
  return out;
}

export const birthYear = (iso: string) => Number(iso.slice(0, 4));

export const locale = (lang: Lang) => `${lang === 'ar' ? 'ar-DZ' : 'fr-DZ'}-u-nu-latn`;

export function formatDate(iso: string, lang: Lang): string {
  if (!isISODate(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(locale(lang), { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(y, m - 1, d));
}

export function formatMonth(key: string, lang: Lang): string {
  if (!isMonthKey(key)) return key;
  const [y, m] = key.split('-').map(Number);
  return new Intl.DateTimeFormat(locale(lang), { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
}
