/* Pure-logic self tests (no browser needed). Run: npm run selftest */
import assert from 'node:assert/strict';
import { buildStatement, nextUnpaidMonths } from '../src/features/billing';
import { parseBackup, BACKUP_FORMAT } from '../src/database/backup';
import { STORES } from '../src/database/db';
import { addMonths, endOfMonth, isISODate, monthRange } from '../src/utils/dates';
import { validateCategory, validateTrainee } from '../src/utils/validation';
import { attendanceId } from '../src/services/attendanceService';
import { defaultSeason } from '../src/services/settingsService';
import type { Category, Payment, Trainee } from '../src/types';

let passed = 0;
const test = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
};

const season = { start: '2026-09-01', end: '2027-06-30' };
const trainee = (joinDate: string): Trainee => ({
  id: 't1', regNumber: 'OSN-2026-0001', fullName: 'Test Trainee', birthDate: '2016-05-01', gender: 'male',
  parentName: 'Parent', parentPhone: '0555123456', phone: '', categoryId: 'c1', status: 'active',
  joinDate, createdAt: '', updatedAt: '',
});
const pay = (month: string, amount: number): Payment => ({ id: month + amount, traineeId: 't1', month, amount, paidAt: '2026-12-01', method: 'cash' });

console.log('dates');
test('addMonths wraps year', () => assert.equal(addMonths('2026-11', 3), '2027-02'));
test('addMonths negative', () => assert.equal(addMonths('2026-01', -1), '2025-12'));
test('endOfMonth leap year', () => assert.equal(endOfMonth('2028-02'), '2028-02-29'));
test('isISODate rejects Feb 30', () => assert.equal(isISODate('2026-02-30'), false));
test('isISODate accepts valid', () => assert.equal(isISODate('2026-12-20'), true));
test('monthRange inclusive', () => assert.deepEqual(monthRange('2026-11', '2027-01'), ['2026-11', '2026-12', '2027-01']));
test('defaultSeason in December', () => assert.deepEqual(defaultSeason('2026-12-20'), { season: '2026-2027', seasonStart: '2026-09-01', seasonEnd: '2027-06-30' }));
test('defaultSeason in June', () => assert.equal(defaultSeason('2027-06-10').season, '2026-2027'));

console.log('billing');
test('partial payment + outstanding', () => {
  const st = buildStatement(trainee('2026-10-15'), 2000, [pay('2026-10', 2000), pay('2026-11', 500)], '2026-12-20', season);
  assert.equal(st.months[0].month, '2026-10');
  assert.equal(st.months.length, 9); // Oct..Jun
  assert.equal(st.outstanding, 3500); // Nov 1500 + Dec 2000
  assert.equal(st.totalPaid, 2500);
  assert.equal(st.paidThrough, '2026-10-31');
  assert.equal(st.months.find((m) => m.month === '2027-01')?.future, true);
});
test('two partial payments complete a month', () => {
  const st = buildStatement(trainee('2026-12-01'), 2000, [pay('2026-12', 1200), pay('2026-12', 800)], '2026-12-20', season);
  assert.equal(st.outstanding, 0);
  assert.equal(st.paidThrough, '2026-12-31');
});
test('future join month is not outstanding', () => {
  const st = buildStatement(trainee('2027-01-05'), 2000, [], '2026-12-20', season);
  assert.equal(st.outstanding, 0);
  assert.equal(st.paidThrough, null);
});
test('trainee from previous season starts at season start', () => {
  const st = buildStatement(trainee('2025-05-01'), 2000, [], '2026-12-20', season);
  assert.equal(st.months[0].month, '2026-09');
  assert.equal(st.outstanding, 8000); // Sep, Oct, Nov, Dec
});
test('prepaid future months extend paidThrough', () => {
  const ps = ['2026-10', '2026-11', '2026-12', '2027-01'].map((m) => pay(m, 2000));
  const st = buildStatement(trainee('2026-10-01'), 2000, ps, '2026-12-20', season);
  assert.equal(st.outstanding, 0);
  assert.equal(st.paidThrough, '2027-01-31');
});
test('no billing after season end', () => {
  const st = buildStatement(trainee('2026-09-01'), 1000, [], '2027-08-15', season);
  assert.equal(st.months.at(-1)?.month, '2027-06');
  assert.equal(st.outstanding, 10000);
});
test('payments of other trainees are ignored', () => {
  const other: Payment = { ...pay('2026-10', 2000), traineeId: 'other' };
  const st = buildStatement(trainee('2026-10-01'), 2000, [other], '2026-12-20', season);
  assert.equal(st.totalPaid, 0);
});
test('nextUnpaidMonths skips fully paid', () => {
  const st = buildStatement(trainee('2026-10-01'), 2000, [pay('2026-10', 2000)], '2026-12-20', season);
  assert.deepEqual(nextUnpaidMonths(st, 2).map((m) => m.month), ['2026-11', '2026-12']);
});
test('floating point amounts stay exact', () => {
  const st = buildStatement(trainee('2026-12-01'), 2000.1, [pay('2026-12', 0.1), pay('2026-12', 2000)], '2026-12-20', season);
  assert.equal(st.outstanding, 0);
});

console.log('validation');
const cats: Category[] = [{ id: 'c1', code: 'U09', birthYearFrom: 2016, birthYearTo: 2017, monthlyFee: 2000, active: true }];
const valid = { fullName: 'Ahmed Benali', birthDate: '2016-03-04', gender: 'male' as const, parentName: 'Karim', parentPhone: '0555 12 34 56', phone: '', categoryId: 'c1', joinDate: '2026-09-10' };
test('valid trainee passes', () => assert.deepEqual(validateTrainee(valid, cats), {}));
test('invalid trainee fields flagged', () => {
  const e = validateTrainee({ ...valid, fullName: 'ab', birthDate: '2999-01-01', parentPhone: '12', categoryId: 'zzz' }, cats);
  assert.deepEqual(Object.keys(e).sort(), ['birthDate', 'categoryId', 'fullName', 'parentPhone']);
  assert.equal(e.birthDate, 'err.future');
});
test('negative fee rejected', () => assert.equal(validateTrainee({ ...valid, monthlyFee: -5 }, cats).monthlyFee, 'err.number'));
test('category year range', () => assert.equal(validateCategory({ code: 'U09', birthYearFrom: 2018, birthYearTo: 2016, monthlyFee: 1, active: true }).birthYearTo, 'err.range'));
test('attendance id is deterministic (no duplicates)', () => assert.equal(attendanceId('2026-12-20', 'abc'), attendanceId('2026-12-20', 'abc')));

console.log('backup');
const emptyData = Object.fromEntries(STORES.map((s) => [s, []]));
const file = (over: object = {}) => JSON.stringify({ format: BACKUP_FORMAT, version: 1, exportedAt: 'x', data: emptyData, ...over });
test('valid backup parses', () => assert.equal(parseBackup(file()).version, 1));
test('garbage rejected', () => assert.throws(() => parseBackup('not json'), /err.backupInvalid/));
test('wrong format rejected', () => assert.throws(() => parseBackup(file({ format: 'other' })), /err.backupInvalid/));
test('newer version rejected', () => assert.throws(() => parseBackup(file({ version: 99 })), /err.backupVersion/));
test('record without id rejected', () => assert.throws(() => parseBackup(file({ data: { ...emptyData, trainees: [{ fullName: 'x' }] } })), /err.backupInvalid/));
test('payment with wrong types rejected', () => assert.throws(() => parseBackup(file({ data: { ...emptyData, payments: [{ id: 'p', amount: '5', traineeId: 't', month: '2026-12' }] } })), /err.backupInvalid/));

console.log(`\n${passed} tests passed`);
