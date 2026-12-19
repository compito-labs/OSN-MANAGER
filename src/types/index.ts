export const CATEGORIES = [
  { id: 'U09', years: [2016, 2017] },
  { id: 'U11', years: [2014, 2015] },
  { id: 'U13', years: [2012, 2013] },
];
export const STATUSES = { present: 'حاضر', absent: 'غائب', late: 'متأخر', excused: 'معذور' };
export type Status = keyof typeof STATUSES;
export interface Trainee {
  id: string; number: string; name: string; birth: string; gender: 'M' | 'F';
  parent: string; phone: string; category: string; photo?: string; archived: boolean;
}
export interface Attendance { id: string; traineeId: string; date: string; status: Status; }
/** One payment toward the subscription of a given month (YYYY-MM). Several per month = partial payments. */
export interface Payment { id: string; traineeId: string; month: string; amount: number; date: string; }
/** Key/value settings, e.g. id 'price:U09' = monthly price of category U09. */
export interface Setting { id: string; value: number; }
