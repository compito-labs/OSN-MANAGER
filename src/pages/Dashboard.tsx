import { CATEGORIES, type Attendance, type Payment, type Trainee } from '../types';
import { today } from '../utils/date';
import { balance, thisMonth, type Prices } from '../utils/finance';

interface Props { trainees: Trainee[]; attendance: Attendance[]; payments: Payment[]; prices: Prices; }

export default function Dashboard({ trainees, attendance, payments, prices }: Props) {
  const active = trainees.filter(t => !t.archived);
  const now = attendance.filter(a => a.date === today());
  const m = thisMonth();
  const stats: [string, number][] = [
    ['إجمالي المتدربين', trainees.length],
    ['النشطون', active.length],
    ['الحاضرون اليوم', now.filter(a => a.status === 'present' || a.status === 'late').length],
    ['الغائبون اليوم', now.filter(a => a.status === 'absent').length],
    ['مداخيل الشهر (دج)', payments.filter(p => p.month === m).reduce((s, p) => s + p.amount, 0)],
    ['المتبقي غير المدفوع (دج)', active.reduce((s, t) => s + balance(t, m, prices, payments), 0)],
    ...CATEGORIES.map(c => [c.id, active.filter(t => t.category === c.id).length] as [string, number]),
  ];
  return <div className="grid">{stats.map(([l, v]) => <div className="card" key={l}><small>{l}</small><strong>{v}</strong></div>)}</div>;
}
