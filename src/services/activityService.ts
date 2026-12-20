import { db } from '../database';
import type { Activity } from '../types';
import { uid } from '../utils/ids';

export async function logActivity(type: string, text: string): Promise<void> {
  await db.activities.put({ id: uid(), at: new Date().toISOString(), type, text });
  const all = await db.activities.getAll();
  if (all.length > 400) {
    const old = all.sort((a, b) => a.at.localeCompare(b.at)).slice(0, all.length - 300);
    await db.activities.bulkRemove(old.map((a) => a.id));
  }
}

export async function recentActivities(limit = 8): Promise<Activity[]> {
  const all = await db.activities.getAll();
  return all.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
