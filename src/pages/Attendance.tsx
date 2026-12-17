import { useState } from 'react';
import { put } from '../database/db';
import { CATEGORIES, STATUSES, type Attendance, type Status, type Trainee } from '../types';
import { today } from '../utils/date';

interface Props { trainees: Trainee[]; attendance: Attendance[]; reload: () => Promise<void>; }

export default function AttendancePage({ trainees, attendance, reload }: Props) {
  const [date, setDate] = useState(today());
  const [cat, setCat] = useState('U09');
  const list = trainees.filter(t => !t.archived && t.category === cat);

  // id = date + trainee, so a second save overwrites instead of duplicating
  async function mark(traineeId: string, status: Status) {
    if (!date) return;
    try {
      await put('attendance', [{ id: `${date}_${traineeId}`, traineeId, date, status }]);
      await reload();
    } catch (e) { alert('تعذر الحفظ: ' + e); }
  }

  return (
    <>
      <input type="date" value={date} onChange={e => setDate(e.target.value)} />
      <select value={cat} onChange={e => setCat(e.target.value)}>{CATEGORIES.map(c => <option key={c.id}>{c.id}</option>)}</select>
      <p><small>يُحفظ كل اختيار تلقائياً.</small></p>
      {!list.length && <p>لا يوجد متدربون في هذه الفئة.</p>}
      {list.map(t => {
        const current = attendance.find(a => a.id === `${date}_${t.id}`)?.status;
        return (
          <div className="card row" key={t.id}>
            <span><b>{t.name}</b></span>
            {(Object.keys(STATUSES) as Status[]).map(s => <button key={s} className={current === s ? 'on' : ''} onClick={() => mark(t.id, s)}>{STATUSES[s]}</button>)}
          </div>
        );
      })}
    </>
  );
}
