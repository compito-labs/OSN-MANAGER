import { AppError } from '../utils/errors';
import { STORES, runTx, wrap, type StoreName } from './db';

export const BACKUP_FORMAT = 'osn-manager-backup';
export const BACKUP_VERSION = 1;

type Rec = Record<string, unknown>;
export interface BackupFile {
  format: string;
  version: number;
  exportedAt: string;
  data: Record<StoreName, Rec[]>;
}

const isRecord = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

export async function exportBackup(): Promise<BackupFile> {
  const data = {} as Record<StoreName, Rec[]>;
  await runTx([...STORES], 'readonly', async (t) => {
    await Promise.all(
      STORES.map(async (s) => {
        data[s] = (await wrap(t.objectStore(s).getAll())) as Rec[];
      }),
    );
  });
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data };
}

export function parseBackup(text: string): BackupFile {
  const invalid = () => new AppError('err.backupInvalid');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw invalid();
  }
  if (!isRecord(raw) || raw.format !== BACKUP_FORMAT || !isRecord(raw.data)) throw invalid();
  if (typeof raw.version !== 'number' || raw.version > BACKUP_VERSION) throw new AppError('err.backupVersion');

  const out = {} as Record<StoreName, Rec[]>;
  for (const s of STORES) {
    const arr = raw.data[s];
    if (!Array.isArray(arr)) throw invalid();
    for (const item of arr) if (!isRecord(item) || typeof item.id !== 'string' || !item.id) throw invalid();
    out[s] = arr as Rec[];
  }
  for (const t of out.trainees) {
    if (typeof t.fullName !== 'string' || typeof t.regNumber !== 'string' || typeof t.categoryId !== 'string') throw invalid();
  }
  for (const p of out.payments) {
    if (typeof p.amount !== 'number' || typeof p.traineeId !== 'string' || typeof p.month !== 'string') throw invalid();
  }
  for (const a of out.attendance) {
    if (typeof a.date !== 'string' || typeof a.traineeId !== 'string' || typeof a.status !== 'string') throw invalid();
  }
  return { format: BACKUP_FORMAT, version: raw.version, exportedAt: String(raw.exportedAt ?? ''), data: out };
}

/** Replaces ALL local data atomically: on any error nothing is changed. */
export async function importBackup(file: BackupFile): Promise<void> {
  await runTx([...STORES], 'readwrite', async (t) => {
    const ops: Promise<unknown>[] = [];
    for (const s of STORES) {
      const os = t.objectStore(s);
      ops.push(wrap(os.clear()));
      for (const item of file.data[s]) ops.push(wrap(os.put(item)));
    }
    await Promise.all(ops);
  });
}

export async function resetAllData(): Promise<void> {
  await runTx([...STORES], 'readwrite', async (t) => {
    await Promise.all(STORES.map((s) => wrap(t.objectStore(s).clear())));
  });
}
