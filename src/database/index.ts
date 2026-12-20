import type { Activity, AttendanceRecord, Category, KV, Payment, Settings, Trainee } from '../types';
import { IdbRepository } from './repository';

export { subscribe, openDb, runTx, wrap, requestPersistence, STORES } from './db';
export type { StoreName } from './db';
export type { Repository } from './repository';

/** Single access point to data. Swap IdbRepository for a cloud repository later. */
export const db = {
  trainees: new IdbRepository<Trainee>('trainees'),
  categories: new IdbRepository<Category>('categories'),
  attendance: new IdbRepository<AttendanceRecord>('attendance'),
  payments: new IdbRepository<Payment>('payments'),
  settings: new IdbRepository<KV<Settings>>('settings'),
  activities: new IdbRepository<Activity>('activities'),
  meta: new IdbRepository<KV>('meta'),
};
