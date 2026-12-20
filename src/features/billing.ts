import type { Category, Payment, Settings, Trainee } from '../types';
import { addMonths, endOfMonth, monthKey, monthRange } from '../utils/dates';

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export interface MonthStatus {
  month: string;
  due: number;
  paid: number;
  remaining: number;
  future: boolean;
}

export interface Statement {
  fee: number;
  months: MonthStatus[];
  outstanding: number; // unpaid amount for months up to and including the current month
  totalPaid: number;
  paidThrough: string | null; // last day covered by an unbroken run of fully-paid months
}

export function effectiveFee(trainee: Trainee, category: Category | undefined, settings: Settings): number {
  return trainee.monthlyFee ?? category?.monthlyFee ?? settings.defaultMonthlyFee;
}

/**
 * Subscriptions are derived, not stored: one monthly charge per month from
 * max(join month, season start) to min(season end, current month + 12).
 * Payments are attached to a month, so partial payments simply leave a remainder.
 */
export function buildStatement(
  trainee: Trainee,
  fee: number,
  payments: Payment[],
  today: string,
  season: { start: string; end: string },
): Statement {
  const cur = monthKey(today);
  const sStart = monthKey(season.start);
  const sEnd = monthKey(season.end);
  const join = monthKey(trainee.joinDate);
  const start = join > sStart ? join : sStart;
  const horizon = addMonths(cur, 12);
  const end = sEnd < horizon ? sEnd : horizon;

  const months: MonthStatus[] = monthRange(start, end).map((m) => {
    const paid = round2(payments.filter((p) => p.traineeId === trainee.id && p.month === m).reduce((a, p) => a + p.amount, 0));
    return { month: m, due: fee, paid, remaining: Math.max(0, round2(fee - paid)), future: m > cur };
  });

  let last: string | null = null;
  for (const m of months) {
    if (m.remaining > 0) break;
    last = m.month;
  }
  return {
    fee,
    months,
    outstanding: round2(months.filter((m) => !m.future).reduce((a, m) => a + m.remaining, 0)),
    totalPaid: round2(months.reduce((a, m) => a + m.paid, 0)),
    paidThrough: last ? endOfMonth(last) : null,
  };
}

/** The first `count` months (current or future) that still have a balance. */
export function nextUnpaidMonths(st: Statement, count: number): MonthStatus[] {
  return st.months.filter((m) => m.remaining > 0).slice(0, count);
}
