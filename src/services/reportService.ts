import { db } from '../database';
import type { AttendanceStatus, Lang, TFn } from '../types';
import { ATTENDANCE_STATUSES } from '../types';
import { formatDate, formatMonth } from '../utils/dates';
import { round2 } from '../features/billing';
import { loadBillingContext, statementFor } from './paymentService';

export type Cell = string | number;
export interface ReportTable {
  title: string;
  headers: string[];
  rows: Cell[][];
}
export interface ReportCtx {
  t: TFn;
  lang: Lang;
}

export async function traineesReport({ t, lang }: ReportCtx, categoryId: string, status: string): Promise<ReportTable> {
  const [trainees, cats] = await Promise.all([db.trainees.getAll(), db.categories.getAll()]);
  const rows = trainees
    .filter((x) => (!categoryId || x.categoryId === categoryId) && (!status || x.status === status))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'ar'))
    .map((x): Cell[] => [
      x.regNumber,
      x.fullName,
      cats.find((c) => c.id === x.categoryId)?.code ?? '',
      formatDate(x.birthDate, lang),
      t(`gender.${x.gender}`),
      x.parentName,
      x.parentPhone,
      t(`status.${x.status}`),
    ]);
  return {
    title: t('reports.trainees'),
    headers: [t('f.regNumber'), t('f.fullName'), t('f.category'), t('f.birthDate'), t('f.gender'), t('f.parentName'), t('f.parentPhone'), t('f.status')],
    rows,
  };
}

export async function attendanceReport({ t }: ReportCtx, from: string, to: string, categoryId: string): Promise<ReportTable> {
  const [trainees, cats, att] = await Promise.all([db.trainees.getAll(), db.categories.getAll(), db.attendance.getAll()]);
  const inRange = att.filter((a) => a.date >= from && a.date <= to);
  const rows = trainees
    .filter((x) => !categoryId || x.categoryId === categoryId)
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'ar'))
    .map((x): Cell[] => {
      const mine = inRange.filter((a) => a.traineeId === x.id);
      const n = (s: AttendanceStatus) => mine.filter((a) => a.status === s).length;
      const rate = mine.length ? Math.round(((n('present') + n('late')) / mine.length) * 100) : 0;
      return [x.regNumber, x.fullName, cats.find((c) => c.id === x.categoryId)?.code ?? '', ...ATTENDANCE_STATUSES.map(n), mine.length, `${rate}%`];
    });
  return {
    title: t('reports.attendance'),
    headers: [t('f.regNumber'), t('f.fullName'), t('f.category'), ...ATTENDANCE_STATUSES.map((s) => t(`att.${s}`)), t('f.sessions'), t('f.rate')],
    rows,
  };
}

export async function paymentsReport({ t, lang }: ReportCtx, from: string, to: string): Promise<ReportTable> {
  const [trainees, payments] = await Promise.all([db.trainees.getAll(), db.payments.getAll()]);
  const byId = new Map(trainees.map((x) => [x.id, x]));
  const list = payments.filter((p) => p.paidAt >= from && p.paidAt <= to).sort((a, b) => a.paidAt.localeCompare(b.paidAt));
  const rows = list.map((p): Cell[] => [
    formatDate(p.paidAt, lang),
    byId.get(p.traineeId)?.regNumber ?? '',
    byId.get(p.traineeId)?.fullName ?? '?',
    formatMonth(p.month, lang),
    p.amount,
    t(`method.${p.method}`),
    p.note ?? '',
  ]);
  rows.push(['', '', t('f.total'), '', round2(list.reduce((a, p) => a + p.amount, 0)), '', '']);
  return {
    title: t('reports.payments'),
    headers: [t('f.date'), t('f.regNumber'), t('f.fullName'), t('f.month'), t('f.amount'), t('f.method'), t('f.note')],
    rows,
  };
}

export async function outstandingReport({ t }: ReportCtx): Promise<ReportTable> {
  const ctx = await loadBillingContext();
  const rows: Cell[][] = [];
  let total = 0;
  for (const x of ctx.trainees.filter((y) => y.status === 'active')) {
    const st = statementFor(x, ctx);
    if (st.outstanding <= 0) continue;
    total += st.outstanding;
    rows.push([x.regNumber, x.fullName, ctx.categories.find((c) => c.id === x.categoryId)?.code ?? '', st.fee, st.totalPaid, st.outstanding]);
  }
  rows.sort((a, b) => Number(b[5]) - Number(a[5]));
  rows.push(['', t('f.total'), '', '', '', round2(total)]);
  return {
    title: t('reports.outstanding'),
    headers: [t('f.regNumber'), t('f.fullName'), t('f.category'), t('f.monthlyFee'), t('f.paid'), t('f.outstanding')],
    rows,
  };
}
