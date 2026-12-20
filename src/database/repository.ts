import { runTx, wrap, type StoreName } from './db';

/**
 * Storage contract used by every service. A future SupabaseRepository can implement
 * the same interface so services and UI do not need to change.
 */
export interface Repository<T extends { id: string }> {
  getAll(): Promise<T[]>;
  get(id: string): Promise<T | undefined>;
  getByIndex(index: string, key: IDBValidKey): Promise<T[]>;
  put(item: T): Promise<void>;
  bulkPut(items: T[]): Promise<void>;
  remove(id: string): Promise<void>;
  bulkRemove(ids: string[]): Promise<void>;
  clear(): Promise<void>;
}

export class IdbRepository<T extends { id: string }> implements Repository<T> {
  private store: StoreName;
  constructor(store: StoreName) {
    this.store = store;
  }
  getAll(): Promise<T[]> {
    return runTx([this.store], 'readonly', (t) => wrap(t.objectStore(this.store).getAll() as IDBRequest<T[]>));
  }
  get(id: string): Promise<T | undefined> {
    return runTx([this.store], 'readonly', (t) => wrap(t.objectStore(this.store).get(id) as IDBRequest<T | undefined>));
  }
  getByIndex(index: string, key: IDBValidKey): Promise<T[]> {
    return runTx([this.store], 'readonly', (t) => wrap(t.objectStore(this.store).index(index).getAll(key) as IDBRequest<T[]>));
  }
  async put(item: T): Promise<void> {
    await runTx([this.store], 'readwrite', async (t) => {
      await wrap(t.objectStore(this.store).put(item));
    });
  }
  async bulkPut(items: T[]): Promise<void> {
    if (items.length === 0) return;
    await runTx([this.store], 'readwrite', async (t) => {
      const os = t.objectStore(this.store);
      await Promise.all(items.map((i) => wrap(os.put(i))));
    });
  }
  async remove(id: string): Promise<void> {
    await runTx([this.store], 'readwrite', async (t) => {
      await wrap(t.objectStore(this.store).delete(id));
    });
  }
  async bulkRemove(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await runTx([this.store], 'readwrite', async (t) => {
      const os = t.objectStore(this.store);
      await Promise.all(ids.map((i) => wrap(os.delete(i))));
    });
  }
  async clear(): Promise<void> {
    await runTx([this.store], 'readwrite', async (t) => {
      await wrap(t.objectStore(this.store).clear());
    });
  }
}
