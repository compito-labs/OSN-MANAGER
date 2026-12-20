import { runTx, wrap, db } from '../database';
import type { KV, Trainee, TraineeStatus } from '../types';
import { AppError } from '../utils/errors';
import { uid } from '../utils/ids';
import { validateTrainee, type TraineeInput } from '../utils/validation';
import { logActivity } from './activityService';

export type { TraineeInput };

function normalize(i: TraineeInput): TraineeInput {
  return {
    ...i,
    fullName: i.fullName.trim().replace(/\s+/g, ' '),
    parentName: i.parentName.trim(),
    parentPhone: i.parentPhone.trim(),
    phone: i.phone.trim(),
  };
}

async function check(input: TraineeInput): Promise<TraineeInput> {
  const clean = normalize(input);
  const errors = validateTrainee(clean, await db.categories.getAll());
  if (Object.keys(errors).length) throw new AppError('err.validation', errors);
  return clean;
}

export async function listTrainees(): Promise<Trainee[]> {
  const all = await db.trainees.getAll();
  return all.sort((a, b) => a.fullName.localeCompare(b.fullName, 'ar'));
}

/** Registration number is allocated inside the same transaction as the insert -> always unique. */
export async function createTrainee(input: TraineeInput): Promise<Trainee> {
  const clean = await check(input);
  const now = new Date().toISOString();
  const trainee = await runTx(['trainees', 'meta'], 'readwrite', async (t) => {
    const meta = t.objectStore('meta');
    const store = t.objectStore('trainees');
    const counter = (await wrap(meta.get('counter'))) as KV<number> | undefined;
    const used = new Set(((await wrap(store.getAll())) as Trainee[]).map((x) => x.regNumber));
    const year = new Date().getFullYear();
    let n = counter?.value ?? 0;
    let reg = '';
    do {
      n += 1;
      reg = `OSN-${year}-${String(n).padStart(4, '0')}`;
    } while (used.has(reg));
    const rec: Trainee = { ...clean, id: uid(), regNumber: reg, status: 'active', createdAt: now, updatedAt: now };
    await wrap(meta.put({ id: 'counter', value: n }));
    await wrap(store.put(rec));
    return rec;
  });
  await logActivity('trainee.add', `${trainee.fullName} · ${trainee.regNumber}`);
  return trainee;
}

export async function updateTrainee(id: string, input: TraineeInput): Promise<Trainee> {
  const existing = await db.trainees.get(id);
  if (!existing) throw new AppError('err.notFound');
  const clean = await check(input);
  const rec: Trainee = { ...existing, ...clean, updatedAt: new Date().toISOString() };
  if (clean.monthlyFee === undefined) delete rec.monthlyFee;
  if (!clean.photo) delete rec.photo;
  await db.trainees.put(rec);
  await logActivity('trainee.edit', rec.fullName);
  return rec;
}

export async function setTraineeStatus(id: string, status: TraineeStatus): Promise<void> {
  const existing = await db.trainees.get(id);
  if (!existing) throw new AppError('err.notFound');
  await db.trainees.put({ ...existing, status, updatedAt: new Date().toISOString() });
  await logActivity(status === 'archived' ? 'trainee.archive' : 'trainee.restore', existing.fullName);
}
