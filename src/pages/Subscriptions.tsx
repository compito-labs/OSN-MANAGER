import { useState } from 'react';
import { put } from '../database/db';
import { CATEGORIES, type Payment, type Trainee } from '../types';
import { today } from '../utils/date';
import { balance, paidIn, priceOf, thisMonth, type Prices } from '../utils/finance';

interface Props { trainees: Trainee[]; payments: Payment[]; prices: Prices; reload: () => Promise<void>; }

export default function Subscriptions({ trainees, payments, prices, reload }: Props) {
  const [m, setM] = useState(thisMonth());
  const [amt, setAmt] = useState<Record<string, string>>({});
  const list = trainees.filter(t => !t.archived);

  async function savePrice(cat: string, v: string) {
    const n = Number(v);
    if (v === '' || !(n >= 0)) return;
    await put('settings', [{ id: `price:${cat}`, value: n }]);
    await reload();
  }
  async function pay(t: Trainee) {
    const n = Number(amt[t.id]);
    if (!(n > 0)) { alert('مبلغ غير صالح'); return; }
    try {
      await put('payments', [{ id: crypto.randomUUID(), traineeId: t.id, month: m, amount: n, date: today() }]);
      setAmt({ ...amt, [t.id]: '' });
      await reload();
    } catch (e) { alert('تعذر الحفظ: ' + e); }
  }

  return (
    <>
      <section className="card">
        <b>السعر الشهري (دج)</b>
        {CATEGORIES.map(c => (
          <label key={c.id}>{c.id}<input type="number" min="0" defaultValue={prices[c.id] ?? ''} onBlur={e => savePrice(c.id, e.target.value)} /></label>
        ))}
      </section>
      <input type="month" value={m} onChange={e => e.target.value && setM(e.target.value)} />
      {!list.length && <p>لا يوجد متدربون نشطون.</p>}
      {list.map(t => {
        const owed = balance(t, m, prices, payments);
        return (
          <div className="card" key={t.id}>
            <b>{t.name}</b> <small>{t.category}</small>
            <p>المطلوب {priceOf(t, prices)} · المدفوع {paidIn(t.id, m, payments)} · المتبقي <b>{owed}</b></p>
            {payments.filter(p => p.traineeId === t.id && p.month === m).map(p => <small key={p.id}>{p.date}: {p.amount} · </small>)}
            <div className="row">
              <input type="number" min="0" placeholder="المبلغ" value={amt[t.id] ?? ''} onChange={e => setAmt({ ...amt, [t.id]: e.target.value })} />
              <button onClick={() => pay(t)}>تسجيل دفعة</button>
            </div>
          </div>
        );
      })}
    </>
  );
}
