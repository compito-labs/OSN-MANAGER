import type { Attendance, Trainee } from '../types';

type Stores = { trainees: Trainee; attendance: Attendance };
let dbp: Promise<IDBDatabase> | undefined;
const open = () => dbp ??= new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('osn-manager', 1);
  r.onupgradeneeded = () => {
    r.result.createObjectStore('trainees', { keyPath: 'id' });
    r.result.createObjectStore('attendance', { keyPath: 'id' });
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
  return JSON.stringify({ app: 'osn', version: 1, trainees: await all('trainees'), attendance: await all('attendance') });
}

/** Replaces all data in one transaction, after validating the file. */
export async function importData(json: string) {
  const d = JSON.parse(json);
  const valid = d?.app === 'osn' && d.version === 1 && Array.isArray(d.trainees) && Array.isArray(d.attendance)
    && d.trainees.every((t: Trainee) => t.id && t.name && t.number)
    && d.attendance.every((a: Attendance) => a.id && a.traineeId && a.date);
  if (!valid) throw new Error('ملف النسخة الاحتياطية غير صالح');
  const db = await open();
  return new Promise<void>((ok, no) => {
    const t = db.transaction(['trainees', 'attendance'], 'readwrite');
    for (const s of ['trainees', 'attendance'] as const) {
      t.objectStore(s).clear();
      d[s].forEach((i: object) => t.objectStore(s).put(i));
    }
    t.oncomplete = () => ok();
    t.onabort = () => no(t.error);
  });
}
