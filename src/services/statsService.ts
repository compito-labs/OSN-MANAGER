import { db } from '../database';
import type { Activity, AttendanceStatus, Category } from '../types';
import { ATTENDANCE_STATUSES } from '../types';
import { monthKey, todayISO } from '../utils/dates';
import { round2 } from '../features/billing';
import { getAttendanceForDate } from './attendanceService';
import { recentActivities } from './activityService';
import { loadBillingContext, statementFor } from './paymentService';

export interface DashboardStats {
  total: number;
  active: number;
  archived: number;
  byCategory: { category: Category; count: number }[];
  todayExpected: number;
  today: Record<AttendanceStatus, number>;
  todayMarked: number;
  monthRevenue: number;
  outstanding: number;
  debtors: number;
  recent: Activity[];
}

export async function getDashboard(today = todayISO()): Promise<DashboardStats> {
  const ctx = await loadBillingContext();
  const active = ctx.trainees.filter((t) => t.status === 'active');
  const activeIds = new Set(active.map((t) => t.id));
  const att = (await getAttendanceForDate(today)).filter((a) => activeIds.has(a.traineeId));
  const todayCounts = { present: 0, absent: 0, late: 0, excused: 0 } as Record<AttendanceStatus, number>;
  for (const a of att) if (ATTENDANCE_STATUSES.includes(a.status)) todayCounts[a.status] += 1;

  let outstanding = 0;
  let debtors = 0;
  for (const t of active) {
    const o = statementFor(t, ctx, today).outstanding;
    if (o > 0) debtors += 1;
    outstanding += o;
  }
  const mk = monthKey(today);
  return {
    total: ctx.trainees.length,
    active: active.length,
    archived: ctx.trainees.length - active.length,
    byCategory: [...ctx.categories]
      .sort((a, b) => b.birthYearFrom - a.birthYearFrom)
      .map((category) => ({ category, count: active.filter((t) => t.categoryId === category.id).length })),
    todayExpected: active.length,
    today: todayCounts,
    todayMarked: att.length,
    monthRevenue: round2(ctx.payments.filter((p) => p.paidAt.startsWith(mk)).reduce((a, p) => a + p.amount, 0)),
    outstanding: round2(outstanding),
    debtors,
    recent: await recentActivities(8),
  };
}
