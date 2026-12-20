/* Runs inside headless Chromium against a real IndexedDB. Started by scripts/run-browser-test.mjs */
import assert from 'node:assert/strict';
import { db } from '../src/database';
import { exportBackup, importBackup, parseBackup, resetAllData } from '../src/database/backup';
import { AppError } from '../src/utils/errors';
import { ensureSeed, listCategories, removeCategory, saveCategory } from '../src/services/categoryService';
import { createTrainee, listTrainees, setTraineeStatus, updateTrainee, type TraineeInput } from '../src/services/traineeService';
import { getAttendanceForDate, getAttendanceHistory, saveAttendance } from '../src/services/attendanceService';
import { addPayment, loadBillingContext, removePayment, renewSubscription, statementFor } from '../src/services/paymentService';
import { getDashboard } from '../src/services/statsService';
import { getSettings, saveSettings } from '../src/services/settingsService';
import { outstandingReport, paymentsReport, traineesReport } from '../src/services/reportService';
import { todayISO } from '../src/utils/dates';

const log: string[] = [];
async function step(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    log.push(`ok   ${name}`);
  } catch (e) {
    log.push(`FAIL ${name}: ${e instanceof Error ? e.message : String(e)}`);
  }
}
const mk = (i: number, categoryId: string): TraineeInput => ({
  fullName: `Trainee Number ${i}`, birthDate: '2016-04-10', gender: i % 2 ? 'male' : 'female', parentName: 'Parent',
  parentPhone: '0555123456', phone: '', categoryId, joinDate: '2026-09-05',
});
const t = (k: string) => k;
const today = todayISO();

(async () => {
  let catId = '';
  await step('seed creates exactly 3 categories, idempotent', async () => {
    await ensureSeed();
    await ensureSeed();
    const c = await listCategories();
    assert.deepEqual(c.map((x) => x.code), ['U09', 'U11', 'U13']);
    catId = c[0].id;
  });
  await step('20 concurrent creates -> 20 unique sequential reg numbers', async () => {
    await Promise.all(Array.from({ length: 20 }, (_, i) => createTrainee(mk(i + 1, catId))));
    const all = await listTrainees();
    assert.equal(all.length, 20);
    assert.equal(new Set(all.map((x) => x.regNumber)).size, 20);
    const nums = all.map((x) => Number(x.regNumber.split('-')[2])).sort((a, b) => a - b);
    assert.deepEqual(nums, Array.from({ length: 20 }, (_, i) => i + 1));
  });
  await step('invalid trainee rejected with field errors, nothing stored', async () => {
    await assert.rejects(createTrainee({ ...mk(99, catId), fullName: 'x', parentPhone: '1' }), (e: unknown) => e instanceof AppError && e.fields.fullName === 'err.name' && e.fields.parentPhone === 'err.phone');
    assert.equal((await listTrainees()).length, 20);
  });
  await step('edit + archive + restore', async () => {
    const first = (await listTrainees())[0];
    const u = await updateTrainee(first.id, { ...mk(1, catId), fullName: 'Renamed Person', monthlyFee: 1500 });
    assert.equal(u.regNumber, first.regNumber);
    assert.equal(u.monthlyFee, 1500);
    await setTraineeStatus(first.id, 'archived');
    assert.equal((await db.trainees.get(first.id))?.status, 'archived');
    await setTraineeStatus(first.id, 'active');
  });
  await step('attendance: saving twice never duplicates, history works', async () => {
    const tr = (await listTrainees()).slice(0, 5);
    await saveAttendance(today, catId, tr.map((x) => ({ traineeId: x.id, status: 'present' as const })), 'U09');
    await saveAttendance(today, catId, tr.map((x, i) => ({ traineeId: x.id, status: i === 0 ? ('late' as const) : ('absent' as const) })), 'U09');
    const day = await getAttendanceForDate(today);
    assert.equal(day.length, 5);
    const h = await getAttendanceHistory(tr[0].id);
    assert.equal(h.length, 1);
    assert.equal(h[0].status, 'late');
  });
  await step('payments: partial, over-payment rejected, renewal, removal', async () => {
    const tr = (await listTrainees()).find((x) => x.fullName === 'Trainee Number 2')!;
    let ctx = await loadBillingContext();
    const before = statementFor(tr, ctx);
    assert.equal(before.fee, 2000);
    await addPayment({ traineeId: tr.id, month: '2026-09', amount: 500, method: 'cash' });
    await assert.rejects(addPayment({ traineeId: tr.id, month: '2026-09', amount: 1600, method: 'cash' }), (e: unknown) => e instanceof AppError && e.fields.amount === 'err.amountExceeds');
    await assert.rejects(addPayment({ traineeId: tr.id, month: '2026-09', amount: -1, method: 'cash' }), AppError);
    ctx = await loadBillingContext();
    assert.equal(statementFor(tr, ctx).months[0].remaining, 1500);
    const recs = await renewSubscription(tr.id, 2, 'cash');
    assert.deepEqual(recs.map((r) => r.month), ['2026-09', '2026-10']);
    ctx = await loadBillingContext();
    assert.equal(statementFor(tr, ctx).months[0].remaining, 0);
    await removePayment(recs[0].id);
    ctx = await loadBillingContext();
    assert.equal(statementFor(tr, ctx).months[0].remaining, 1500);
  });
  await step('category in use cannot be deleted; unused can', async () => {
    await assert.rejects(removeCategory(catId), (e: unknown) => e instanceof AppError && e.code === 'err.categoryInUse');
    const c = await saveCategory({ code: 'u15', birthYearFrom: 2010, birthYearTo: 2011, monthlyFee: 2500, active: true });
    assert.equal(c.code, 'U15');
    await assert.rejects(saveCategory({ code: 'U15', birthYearFrom: 2010, birthYearTo: 2011, monthlyFee: 1, active: true }), (e: unknown) => e instanceof AppError && e.fields.code === 'err.duplicate');
    await removeCategory(c.id);
  });
  await step('dashboard numbers are consistent', async () => {
    const d = await getDashboard();
    assert.equal(d.total, 20);
    assert.equal(d.active, 20);
    assert.equal(d.todayMarked, 5);
    assert.equal(d.today.late, 1);
    assert.equal(d.today.absent, 4);
    assert.equal(d.byCategory.find((x) => x.category.id === catId)?.count, 20);
    assert.ok(d.outstanding > 0 && d.debtors > 0);
    assert.ok(d.recent.length > 0);
  });
  await step('settings validation and persistence', async () => {
    await assert.rejects(saveSettings({ seasonEnd: '2020-01-01' }), AppError);
    const s = await saveSettings({ defaultMonthlyFee: 2200, theme: 'dark', lang: 'fr' });
    assert.equal((await getSettings()).defaultMonthlyFee, 2200);
    assert.equal(s.theme, 'dark');
    await saveSettings({ lang: 'ar', theme: 'system', defaultMonthlyFee: 2000 });
  });
  await step('reports build tables', async () => {
    const rc = { t, lang: 'ar' as const };
    assert.equal((await traineesReport(rc, '', '')).rows.length, 20);
    assert.ok((await paymentsReport(rc, '2000-01-01', '2100-01-01')).rows.length >= 2);
    assert.ok((await outstandingReport(rc)).rows.length >= 2);
  });
  await step('backup export -> reset -> import restores identical data', async () => {
    const snap = await exportBackup();
    const text = JSON.stringify(snap);
    await resetAllData();
    assert.equal((await listTrainees()).length, 0);
    await importBackup(parseBackup(text));
    const again = await exportBackup();
    for (const k of Object.keys(snap.data) as (keyof typeof snap.data)[]) {
      assert.equal(again.data[k].length, snap.data[k].length, `store ${k}`);
    }
    assert.equal((await listTrainees()).length, 20);
    const next = await createTrainee(mk(21, catId));
    assert.equal(next.regNumber.endsWith('0021'), true, 'counter survives restore: ' + next.regNumber);
  });
  await step('failed import rolls back (existing data untouched)', async () => {
    const good = parseBackup(JSON.stringify(await exportBackup()));
    const before = (await listTrainees()).length;
    const bad = structuredClone(good);
    // an object with a non-cloneable value makes IndexedDB throw mid-transaction
    (bad.data.payments as unknown[]).push({ id: 'poison', amount: 1, traineeId: 'x', month: '2026-09', bad: () => 1 });
    await assert.rejects(importBackup(bad));
    assert.equal((await listTrainees()).length, before);
  });
  (window as unknown as { __result: string[]; __done: boolean }).__result = log;
  (window as unknown as { __done: boolean }).__done = true;
})();
