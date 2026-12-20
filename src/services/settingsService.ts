import { db } from '../database';
import type { Settings } from '../types';
import { AppError } from '../utils/errors';
import { isISODate, todayISO } from '../utils/dates';

export function defaultSeason(today = todayISO()) {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const startYear = m >= 9 ? y : y - 1; // academic season: September -> June
  return { season: `${startYear}-${startYear + 1}`, seasonStart: `${startYear}-09-01`, seasonEnd: `${startYear + 1}-06-30` };
}

export function defaultSettings(): Settings {
  return { academyName: 'Olympic Sports Nedroma', ...defaultSeason(), defaultMonthlyFee: 2000, currency: 'DZD', lang: 'ar', theme: 'system' };
}

export async function getSettings(): Promise<Settings> {
  const rec = await db.settings.get('app');
  return { ...defaultSettings(), ...(rec?.value ?? {}) };
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...patch };
  const fields: Record<string, string> = {};
  if (!next.academyName.trim()) fields.academyName = 'err.required';
  if (!next.season.trim()) fields.season = 'err.required';
  if (!isISODate(next.seasonStart)) fields.seasonStart = 'err.date';
  if (!isISODate(next.seasonEnd)) fields.seasonEnd = 'err.date';
  if (!fields.seasonStart && !fields.seasonEnd && next.seasonEnd < next.seasonStart) fields.seasonEnd = 'err.range';
  if (!Number.isFinite(next.defaultMonthlyFee) || next.defaultMonthlyFee < 0) fields.defaultMonthlyFee = 'err.number';
  if (Object.keys(fields).length) throw new AppError('err.validation', fields);
  await db.settings.put({ id: 'app', value: next });
  return next;
}
