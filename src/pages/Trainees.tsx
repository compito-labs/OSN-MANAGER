import { useState, type FormEvent } from 'react';
import { put } from '../database/db';
import { CATEGORIES, STATUSES, type Attendance, type Trainee } from '../types';
import { shrink } from '../utils/image';

interface Props { trainees: Trainee[]; attendance: Attendance[]; reload: () => Promise<void>; }
const blank = (): Trainee => ({ id: '', number: '', name: '', birth: '', gender: 'M', parent: '', phone: '', category: 'U09', archived: false });

export default function Trainees({ trainees, attendance, reload }: Props) {
  const [form, setForm] = useState<Trainee>();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [archived, setArchived] = useState(false);
  const set = (p: Partial<Trainee>) => setForm(f => f && { ...f, ...p });

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form?.name.trim()) return;
    const next = Math.max(0, ...trainees.map(t => Number(t.number.split('-')[1]) || 0)) + 1;
    try {
      await put('trainees', [{ ...form, name: form.name.trim(), id: form.id || crypto.randomUUID(), number: form.number || `OSN-${String(next).padStart(4, '0')}` }]);
      await reload();
      setForm(undefined);
    } catch (err) { alert('تعذر الحفظ: ' + err); }
  }

  if (form) return (
    <form className="card" onSubmit={save}>
      <label>الاسم الكامل<input required value={form.name} onChange={e => set({ name: e.target.value })} /></label>
      <label>تاريخ الميلاد<input type="date" required value={form.birth} onChange={e => {
        const c = CATEGORIES.find(c => c.years.includes(Number(e.target.value.slice(0, 4))));
        set({ birth: e.target.value, ...(c && { category: c.id }) });
      }} /></label>
      <label>الجنس<select value={form.gender} onChange={e => set({ gender: e.target.value as 'M' | 'F' })}><option value="M">ذكر</option><option value="F">أنثى</option></select></label>
      <label>الفئة<select value={form.category} onChange={e => set({ category: e.target.value })}>{CATEGORIES.map(c => <option key={c.id}>{c.id}</option>)}</select></label>
      <label>ولي الأمر<input value={form.parent} onChange={e => set({ parent: e.target.value })} /></label>
      <label>الهاتف<input type="tel" value={form.phone} onChange={e => set({ phone: e.target.value })} /></label>
      <label>الصورة<input type="file" accept="image/*" onChange={async e => {
        const f = e.target.files?.[0];
        if (f) set({ photo: await shrink(f) });
      }} /></label>
      <button>حفظ</button>
      <button type="button" onClick={() => setForm(undefined)}>إلغاء</button>
      {form.id && <>
        <h3>سجل الحضور</h3>
        {attendance.filter(a => a.traineeId === form.id).sort((a, b) => b.date.localeCompare(a.date)).map(a => <p key={a.id}>{a.date} — {STATUSES[a.status]}</p>)}
      </>}
    </form>
  );

  const list = trainees.filter(t => t.archived === archived && (!cat || t.category === cat) && `${t.name} ${t.number} ${t.phone}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <button onClick={() => setForm(blank())}>+ متدرب جديد</button>
      <input placeholder="بحث بالاسم أو الرقم أو الهاتف" value={q} onChange={e => setQ(e.target.value)} />
      <select value={cat} onChange={e => setCat(e.target.value)}><option value="">كل الفئات</option>{CATEGORIES.map(c => <option key={c.id}>{c.id}</option>)}</select>
      <label className="inline"><input type="checkbox" checked={archived} onChange={e => setArchived(e.target.checked)} />المؤرشفون</label>
      {!list.length && <p>لا توجد نتائج.</p>}
      {list.map(t => (
        <div className="card row" key={t.id}>
          {t.photo && <img src={t.photo} alt="" />}
          <span><b>{t.name}</b><small>{t.number} · {t.category}</small></span>
          <button onClick={() => setForm(t)}>تعديل</button>
          <button onClick={async () => { await put('trainees', [{ ...t, archived: !t.archived }]); await reload(); }}>{t.archived ? 'استرجاع' : 'أرشفة'}</button>
        </div>
      ))}
    </>
  );
}
