import type { Lang } from '../types';
import { ar } from './ar';
import { fr } from './fr';

/** French falls back to Arabic for any key not yet translated. */
export function translate(lang: Lang, key: string): string {
  return (lang === 'fr' ? fr[key] : undefined) ?? ar[key] ?? key;
}
