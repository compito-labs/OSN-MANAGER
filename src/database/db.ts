import { todayISO } from '../utils/dates';

export const STORES = ['trainees', 'categories', 'attendance', 'payments', 'settings', 'activities', 'meta'] as const;
export type StoreName = (typeof STORES)[number];

const DB_NAME = 'osn-manager';
const DB_VERSION = 2; // v1 = earlier prototype (2 stores, different field names); v2 = this schema
let dbPromise: Promise<IDBDatabase> | null = null;

const listeners = new Set<() => void>();
/** Subscribe to "data changed" events (fired after every committed write). */
export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
const notifyChange = () => listeners.forEach((l) => l());

interface LegacyTrainee {
  id: string;
  number?: string;
  name?: string;
  birth?: string;
  gender?: string;
  parent?: string;
  phone?: string;
  category?: string;
  photo?: string;
  archived?: boolean;
}
interface LegacyAttendance {
  id: string;
  traineeId: string;
  date: string;
  status: string;
}
const LEGACY_CATEGORIES: [string, number, number][] = [['U09', 2016, 2017], ['U11', 2014, 2015], ['U13', 2012, 2013]];

/**
 * Converts data written by the v1 prototype (fields name/number/birth/parent/archived...)
 * to the v2 schema, in place, inside the upgrade transaction. Failure aborts the upgrade,
 * leaving the old data untouched.
 */
function migrateFromV1(tx: IDBTransaction): void {
  const now = new Date().toISOString();
  const today = todayISO();
  const cats = tx.objectStore('categories');
  const known = new Set<string>();
  for (const [code, from, to] of LEGACY_CATEGORIES) {
    known.add(code);
    cats.put({ id: `legacy-${code}`, code, birthYearFrom: from, birthYearTo: to, monthlyFee: 2000, active: true });
  }
  tx.objectStore('meta').put({ id: 'seeded', value: true });

  const trainees = tx.objectStore('trainees');
  const attendance = tx.objectStore('attendance');
  const categoryOf = new Map<string, string>();
  const tReq = trainees.getAll() as IDBRequest<LegacyTrainee[]>;
  tReq.onsuccess = () => {
    for (const o of tReq.result) {
      if (typeof o.name !== 'string') continue; // already in the new format
      const code = o.category || 'U09';
      const birthDate = o.birth || '2016-01-01';
      if (!known.has(code)) {
        known.add(code);
        const y = Number(birthDate.slice(0, 4)) || 2016;
        cats.put({ id: `legacy-${code}`, code, birthYearFrom: y, birthYearTo: y, monthlyFee: 2000, active: true });
      }
      categoryOf.set(o.id, `legacy-${code}`);
      trainees.put({
        id: o.id,
        regNumber: o.number || o.id,
        fullName: o.name,
        birthDate,
        gender: o.gender === 'F' ? 'female' : 'male',
        parentName: o.parent || '',
        parentPhone: o.phone || '',
        phone: '',
        categoryId: `legacy-${code}`,
        ...(o.photo ? { photo: o.photo } : {}),
        status: o.archived ? 'archived' : 'active',
        joinDate: today, // unknown in v1: no retroactive balance is created
        createdAt: now,
        updatedAt: now,
      });
    }
    const aReq = attendance.getAll() as IDBRequest<LegacyAttendance[]>;
    aReq.onsuccess = () => {
      for (const a of aReq.result) {
        attendance.put({ ...a, id: `${a.date}_${a.traineeId}`, categoryId: categoryOf.get(a.traineeId) ?? '', updatedAt: now });
      }
    };
  };
}

export function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        dbPromise = null;
        reject(new Error('IndexedDB is not available'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (ev) => {
        const db = req.result;
        const tx = req.transaction as IDBTransaction;
        const ensureIndex = (store: IDBObjectStore, field: string) => {
          if (!store.indexNames.contains(field)) store.createIndex(field, field);
        };
        for (const name of STORES) {
          const store = db.objectStoreNames.contains(name) ? tx.objectStore(name) : db.createObjectStore(name, { keyPath: 'id' });
          if (name === 'trainees') ['categoryId', 'status'].forEach((f) => ensureIndex(store, f));
          if (name === 'attendance') ['date', 'traineeId'].forEach((f) => ensureIndex(store, f));
          if (name === 'payments') ensureIndex(store, 'traineeId');
        }
        if (ev.oldVersion === 1) migrateFromV1(tx);
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        reject(req.error ?? new Error('Failed to open IndexedDB'));
      };
    });
  }
  return dbPromise;
}

export function wrap<T>(r: IDBRequest<T>): Promise<T> {
  const p = new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  // When a transaction aborts, every pending request rejects. runTx already surfaces the real
  // error, so silence the extra "unhandled rejection" noise from sibling requests.
  p.catch(() => undefined);
  return p;
}

function txDone(t: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error ?? new Error('Transaction aborted'));
  });
}

/**
 * Runs `fn` inside one transaction. Only await IDB requests (via `wrap`) inside `fn`,
 * otherwise the transaction auto-commits. If `fn` throws, everything is rolled back.
 */
export async function runTx<T>(stores: StoreName[], mode: IDBTransactionMode, fn: (t: IDBTransaction) => Promise<T>): Promise<T> {
  const db = await openDb();
  const t = db.transaction(stores, mode);
  const done = txDone(t);
  done.catch(() => undefined);
  try {
    const result = await fn(t);
    await done;
    if (mode === 'readwrite') notifyChange();
    return result;
  } catch (err) {
    try {
      t.abort();
    } catch {
      /* already finished */
    }
    throw err;
  }
}

export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
