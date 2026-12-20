import { db } from '../database';
import type { AttendanceRecord, AttendanceStatus } from '../types';
import { ATTENDANCE_STATUSES } from '../types';
import { AppError } from '../utils/errors';
import { isISODate } from '../utils/dates';
import { logActivity } from './activityService';

export interface AttendanceEntry {
  traineeId: string;
  status: AttendanceStatus;
  note?: string;
}

/** Deterministic id => saving the same trainee/day twice overwrites instead of duplicating. */
export const attendanceId = (date: string, traineeId: string) => `${date}_${traineeId}`;

export const getAttendanceForDate = (date: string) => db.attendance.getByIndex('date', date);

export async function getAttendanceHistory(traineeId: string): Promise<AttendanceRecord[]> {
  const rows = await db.attendance.getByIndex('traineeId', traineeId);
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}

export async function saveAttendance(date: string, categoryId: string, entries: AttendanceEntry[], categoryLabel = ''): Promise<number> {
  if (!isISODate(date)) throw new AppError('err.date', { date: 'err.date' });
  if (entries.length === 0) throw new AppError('err.nothingToSave');
  if (entries.some((e) => !ATTENDANCE_STATUSES.includes(e.status))) throw new AppError('err.validation');
  const now = new Date().toISOString();
  const records: AttendanceRecord[] = entries.map((e) => ({
    id: attendanceId(date, e.traineeId),
    date,
    traineeId: e.traineeId,
    categoryId,
    status: e.status,
    ...(e.note?.trim() ? { note: e.note.trim() } : {}),
    updatedAt: now,
  }));
  await db.attendance.bulkPut(records);
  await logActivity('attendance.save', `${categoryLabel} · ${date} · ${records.length}`);
  return records.length;
}

export function summarize(records: AttendanceRecord[]): Record<AttendanceStatus, number> & { total: number } {
  const s = { present: 0, absent: 0, late: 0, excused: 0, total: records.length };
  for (const r of records) s[r.status] += 1;
  return s;
}
