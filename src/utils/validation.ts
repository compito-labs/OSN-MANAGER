import type { Category, Trainee } from '../types';
import type { FieldErrors } from './errors';
import { isISODate, todayISO } from './dates';

export type TraineeInput = Omit<Trainee, 'id' | 'regNumber' | 'status' | 'createdAt' | 'updatedAt'>;

export const isPhone = (s: string) => /^\+?[0-9\s-]{8,16}$/.test(s.trim());

export function validateTrainee(i: TraineeInput, categories: Category[]): FieldErrors {
  const e: FieldErrors = {};
  if (i.fullName.trim().length < 3) e.fullName = 'err.name';
  if (!isISODate(i.birthDate)) e.birthDate = 'err.date';
  else if (i.birthDate > todayISO()) e.birthDate = 'err.future';
  if (i.gender !== 'male' && i.gender !== 'female') e.gender = 'err.required';
  if (!i.parentName.trim()) e.parentName = 'err.required';
  if (!isPhone(i.parentPhone)) e.parentPhone = 'err.phone';
  if (i.phone.trim() && !isPhone(i.phone)) e.phone = 'err.phone';
  if (!categories.some((c) => c.id === i.categoryId)) e.categoryId = 'err.required';
  if (i.monthlyFee !== undefined && (!Number.isFinite(i.monthlyFee) || i.monthlyFee < 0)) e.monthlyFee = 'err.number';
  if (!isISODate(i.joinDate)) e.joinDate = 'err.date';
  return e;
}

export function validateCategory(c: Omit<Category, 'id'>): FieldErrors {
  const e: FieldErrors = {};
  if (!c.code.trim()) e.code = 'err.required';
  const ok = (y: number) => Number.isInteger(y) && y >= 1990 && y <= 2100;
  if (!ok(c.birthYearFrom)) e.birthYearFrom = 'err.number';
  if (!ok(c.birthYearTo)) e.birthYearTo = 'err.number';
  if (!e.birthYearFrom && !e.birthYearTo && c.birthYearFrom > c.birthYearTo) e.birthYearTo = 'err.range';
  if (!Number.isFinite(c.monthlyFee) || c.monthlyFee < 0) e.monthlyFee = 'err.number';
  return e;
}
