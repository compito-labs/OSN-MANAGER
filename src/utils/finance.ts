import type { Payment, Trainee } from '../types';
import { today } from './date';

export type Prices = Record<string, number>;
export const thisMonth = () => today().slice(0, 7);
export const paidIn = (traineeId: string, month: string, pays: Payment[]) =>
  pays.filter(p => p.traineeId === traineeId && p.month === month).reduce((s, p) => s + p.amount, 0);
export const priceOf = (t: Trainee, prices: Prices) => prices[t.category] ?? 0;
export const balance = (t: Trainee, month: string, prices: Prices, pays: Payment[]) =>
  Math.max(0, priceOf(t, prices) - paidIn(t.id, month, pays));
