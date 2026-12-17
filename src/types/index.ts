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
