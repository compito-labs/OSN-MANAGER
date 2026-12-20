/* Creates a REAL v1 prototype database (old schema), then opens it with the v2 code. */
import assert from 'node:assert/strict';
import { db } from '../src/database';
import { ensureSeed, listCategories } from '../src/services/categoryService';
import { createTrainee, listTrainees } from '../src/services/traineeService';
import { getAttendanceHistory } from '../src/services/attendanceService';
import { getDashboard } from '../src/services/statsService';

const log: string[] = [];
async function step(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    log.push(`ok   ${name}`);
  } catch (e) {
    log.push(`FAIL ${name}: ${e instanceof Error ? e.message : String(e)}`);
  }
}

function seedLegacyV1(): Promise<void> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('osn-manager', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('trainees', { keyPath: 'id' });
      r.result.createObjectStore('attendance', { keyPath: 'id' });
    };
    r.onerror = () => reject(r.error);
    r.onsuccess = () => {
      const d = r.result;
      const t = d.transaction(['trainees', 'attendance'], 'readwrite');
      t.objectStore('trainees').put({ id: 'old1', number: 'OSN-0001', name: 'Yassine Old', birth: '2015-03-02', gender: 'M', parent: 'Old Parent', phone: '0661000001', category: 'U11', archived: false });
      t.objectStore('trainees').put({ id: 'old2', number: 'OSN-0002', name: 'Lina Old', birth: '2012-07-09', gender: 'F', parent: 'Old Parent 2', phone: '0661000002', category: 'U13', archived: true, photo: 'data:image/jpeg;base64,AAAA' });
      t.objectStore('attendance').put({ id: '2026-12-10_old1', traineeId: 'old1', date: '2026-12-10', status: 'late' });
      t.oncomplete = () => {
        d.close();
        resolve();
      };
      t.onerror = () => reject(t.error);
    };
  });
}

(async () => {
  await step('v1 data is migrated to the v2 schema', async () => {
    await seedLegacyV1();
    const list = await listTrainees();
    assert.equal(list.length, 2);
    const y = list.find((x) => x.id === 'old1')!;
    assert.equal(y.fullName, 'Yassine Old');
    assert.equal(y.regNumber, 'OSN-0001');
    assert.equal(y.gender, 'male');
    assert.equal(y.parentName, 'Old Parent');
    assert.equal(y.parentPhone, '0661000001');
    assert.equal(y.status, 'active');
    const l = list.find((x) => x.id === 'old2')!;
    assert.equal(l.gender, 'female');
    assert.equal(l.status, 'archived');
    assert.equal(l.photo, 'data:image/jpeg;base64,AAAA');
  });
  await step('legacy categories exist, no duplicates after ensureSeed', async () => {
    await ensureSeed();
    const c = await listCategories();
    assert.deepEqual(c.map((x) => x.code), ['U09', 'U11', 'U13']);
    const y = (await listTrainees()).find((x) => x.id === 'old1')!;
    assert.equal(c.find((x) => x.id === y.categoryId)?.code, 'U11');
  });
  await step('legacy attendance keeps id/status and gains categoryId', async () => {
    const h = await getAttendanceHistory('old1');
    assert.equal(h.length, 1);
    assert.equal(h[0].id, '2026-12-10_old1');
    assert.equal(h[0].status, 'late');
    assert.ok(h[0].categoryId.startsWith('legacy-'));
  });
  await step('new trainee can be created next to migrated ones', async () => {
    const cats = await listCategories();
    const n = await createTrainee({ fullName: 'Brand New Kid', birthDate: '2016-01-01', gender: 'male', parentName: 'P', parentPhone: '0555000000', phone: '', categoryId: cats[0].id, joinDate: '2026-12-01' });
    assert.notEqual(n.regNumber, 'OSN-0001');
    assert.equal((await db.trainees.getAll()).length, 3);
  });
  await step('dashboard works on migrated data', async () => {
    const d = await getDashboard();
    assert.equal(d.total, 3);
    assert.equal(d.archived, 1);
  });
  (window as unknown as { __result: string[]; __done: boolean }).__result = log;
  (window as unknown as { __done: boolean }).__done = true;
})();
