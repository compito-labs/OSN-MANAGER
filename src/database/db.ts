import type { Attendance, Payment, Setting, Trainee } from '../types';

type Stores = { trainees: Trainee; attendance: Attendance; payments: Payment; settings: Setting };
const NAMES = ['trainees', 'attendance', 'payments', 'settings'] as const;

let dbp: Promise<IDBDatabase> | undefined;
const open = () => dbp ??= new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('osn-manager', 2);
  r.onupgradeneeded = () => {
    for (const n of NAMES) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: 'id' });
  };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});

export async function all<K extends keyof Stores>(store: K): Promise<Stores[K][]> {
  const db = await open();
  return new Promise((ok, no) => {
    const r = db.transaction(store).objectStore(store).getAll();
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}

export async function put<K extends keyof Stores>(store: K, items: Stores[K][]) {
  const db = await open();
  return new Promise<void>((ok, no) => {
    const t = db.transaction(store, 'readwrite');
    items.forEach(i => t.objectStore(store).put(i));
    t.oncomplete = () => ok();
    t.onabort = () => no(t.error);
  });
}

export async function exportData() {
  const out: Record<string, unknown> = { app: 'osn', version: 2 };
  for (const n of NAMES) out[n] = await all(n);
  return JSON.stringify(out);
}

/** Replaces all data in one transaction, after validating the file (accepts v1 and v2 backups). */
export async function importData(json: string) {
  const d = JSON.parse(json);
  for (const n of NAMES) d[n] ??= [];
  const valid = d?.app === 'osn' && (d.version === 1 || d.version === 2) && NAMES.every(n => Array.isArray(d[n]))
    && d.trainees.every((t: Trainee) => t.id && t.name && t.number)
    && d.attendance.every((a: Attendance) => a.id && a.traineeId && a.date)
    && d.payments.every((p: Payment) => p.id && p.traineeId && p.month && p.amount > 0)
    && d.settings.every((s: Setting) => s.id && Number.isFinite(s.value));
  if (!valid) throw new Error('ملف النسخة الاحتياطية غير صالح');
  const db = await open();
  return new Promise<void>((ok, no) => {
    const t = db.transaction([...NAMES], 'readwrite');
    for (const s of NAMES) {
      t.objectStore(s).clear();
      d[s].forEach((i: object) => t.objectStore(s).put(i));
    }
    t.oncomplete = () => ok();
    t.onabort = () => no(t.error);
  });
}
