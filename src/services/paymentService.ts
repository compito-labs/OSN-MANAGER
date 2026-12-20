import { db } from '../database';
import type { Category, Payment, PaymentMethod, Settings, Trainee } from '../types';
import { PAYMENT_METHODS } from '../types';
import { buildStatement, effectiveFee, nextUnpaidMonths, round2, type Statement } from '../features/billing';
import { AppError, type FieldErrors } from '../utils/errors';
import { uid } from '../utils/ids';
import { isMonthKey, todayISO } from '../utils/dates';
import { logActivity } from './activityService';
import { getSettings } from './settingsService';

export interface BillingContext {
  settings: Settings;
  categories: Category[];
  trainees: Trainee[];
  payments: Payment[];
}

export async function loadBillingContext(): Promise<BillingContext> {
  const [settings, categories, trainees, payments] = await Promise.all([
    getSettings(),
    db.categories.getAll(),
    db.trainees.getAll(),
    db.payments.getAll(),
  ]);
  return { settings, categories, trainees, payments };
}

export function statementFor(trainee: Trainee, ctx: BillingContext, today = todayISO()): Statement {
  const cat = ctx.categories.find((c) => c.id === trainee.categoryId);
  const fee = effectiveFee(trainee, cat, ctx.settings);
  return buildStatement(
    trainee,
    fee,
    ctx.payments.filter((p) => p.traineeId === trainee.id),
    today,
    { start: ctx.settings.seasonStart, end: ctx.settings.seasonEnd },
  );
}

export interface PaymentInput {
  traineeId: string;
  month: string;
  amount: number;
  method: PaymentMethod;
  note?: string;
}

export async function addPayment(input: PaymentInput): Promise<Payment> {
  const ctx = await loadBillingContext();
  const trainee = ctx.trainees.find((t) => t.id === input.traineeId);
  if (!trainee) throw new AppError('err.notFound');
  const errors: FieldErrors = {};
  if (!isMonthKey(input.month)) errors.month = 'err.date';
  if (!Number.isFinite(input.amount) || input.amount <= 0) errors.amount = 'err.amount';
  if (!PAYMENT_METHODS.includes(input.method)) errors.method = 'err.required';
  if (Object.keys(errors).length) throw new AppError('err.validation', errors);

  const m = statementFor(trainee, ctx).months.find((x) => x.month === input.month);
  if (!m) throw new AppError('err.validation', { month: 'err.monthOutOfSeason' });
  const amount = round2(input.amount);
  if (amount > m.remaining + 0.001) throw new AppError('err.validation', { amount: 'err.amountExceeds' });

  const rec: Payment = {
    id: uid(),
    traineeId: trainee.id,
    month: input.month,
    amount,
    paidAt: todayISO(),
    method: input.method,
    ...(input.note?.trim() ? { note: input.note.trim() } : {}),
  };
  await db.payments.put(rec);
  await logActivity('payment.add', `${trainee.fullName} · ${amount}`);
  return rec;
}

/** Renewal = pay the remaining balance of the next `count` unpaid months in one step. */
export async function renewSubscription(traineeId: string, count: number, method: PaymentMethod): Promise<Payment[]> {
  if (!Number.isInteger(count) || count < 1 || count > 12) throw new AppError('err.validation', { count: 'err.number' });
  const ctx = await loadBillingContext();
  const trainee = ctx.trainees.find((t) => t.id === traineeId);
  if (!trainee) throw new AppError('err.notFound');
  const months = nextUnpaidMonths(statementFor(trainee, ctx), count);
  if (months.length === 0) throw new AppError('err.nothingToRenew');
  const recs: Payment[] = months.map((m) => ({
    id: uid(),
    traineeId,
    month: m.month,
    amount: m.remaining,
    paidAt: todayISO(),
    method,
    note: 'renewal',
  }));
  await db.payments.bulkPut(recs);
  await logActivity('payment.renew', `${trainee.fullName} · ${recs.length}`);
  return recs;
}

export async function removePayment(id: string): Promise<void> {
  const p = await db.payments.get(id);
  if (!p) return;
  await db.payments.remove(id);
  await logActivity('payment.remove', `${p.month} · ${p.amount}`);
}
