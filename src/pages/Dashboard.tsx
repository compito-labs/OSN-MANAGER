import { CATEGORIES, type Attendance, type Trainee } from '../types';
import { today } from '../utils/date';

export default function Dashboard({ trainees, attendance }: { trainees: Trainee[]; attendance: Attendance[] }) {
  const active = trainees.filter(t => !t.archived);
  const now = attendance.filter(a => a.date === today());
  const stats: [string, number][] = [
    ['إجمالي المتدربين', trainees.length],
    ['النشطون', active.length],
    ['الحاضرون اليوم', now.filter(a => a.status === 'present' || a.status === 'late').length],
    ['الغائبون اليوم', now.filter(a => a.status === 'absent').length],
    ...CATEGORIES.map(c => [c.id, active.filter(t => t.category === c.id).length] as [string, number]),
  ];
  return <div className="grid">{stats.map(([l, v]) => <div className="card" key={l}><small>{l}</small><strong>{v}</strong></div>)}</div>;
}
