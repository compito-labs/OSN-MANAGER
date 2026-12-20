import { db } from '../database';
import type { Category } from '../types';
import { AppError } from '../utils/errors';
import { uid } from '../utils/ids';
import { validateCategory } from '../utils/validation';
import { getSettings } from './settingsService';

const SEED = [
  { code: 'U09', birthYearFrom: 2016, birthYearTo: 2017 },
  { code: 'U11', birthYearFrom: 2014, birthYearTo: 2015 },
  { code: 'U13', birthYearFrom: 2012, birthYearTo: 2013 },
];

/** Creates U09/U11/U13 once. Deleting them later never re-seeds. */
export async function ensureSeed(): Promise<void> {
  if (await db.meta.get('seeded')) return;
  if ((await db.categories.getAll()).length === 0) {
    const s = await getSettings();
    await db.categories.bulkPut(SEED.map((c) => ({ ...c, id: uid(), monthlyFee: s.defaultMonthlyFee, active: true })));
  }
  await db.meta.put({ id: 'seeded', value: true });
}

export async function listCategories(): Promise<Category[]> {
  const all = await db.categories.getAll();
  return all.sort((a, b) => b.birthYearFrom - a.birthYearFrom);
}

export async function saveCategory(input: Omit<Category, 'id'> & { id?: string }): Promise<Category> {
  const clean = { ...input, code: input.code.trim().toUpperCase() };
  const errors = validateCategory(clean);
  const all = await db.categories.getAll();
  if (!errors.code && all.some((c) => c.id !== clean.id && c.code === clean.code)) errors.code = 'err.duplicate';
  if (Object.keys(errors).length) throw new AppError('err.validation', errors);
  const rec: Category = { ...clean, id: clean.id ?? uid() };
  await db.categories.put(rec);
  return rec;
}

export async function removeCategory(id: string): Promise<void> {
  if ((await db.trainees.getByIndex('categoryId', id)).length > 0) throw new AppError('err.categoryInUse');
  await db.categories.remove(id);
}

export function categoryForBirthYear(categories: Category[], year: number): Category | undefined {
  return categories.find((c) => c.active && year >= c.birthYearFrom && year <= c.birthYearTo);
}
