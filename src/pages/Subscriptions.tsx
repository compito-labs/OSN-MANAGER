import { useState } from 'react';
import { Empty, Loading, Modal } from '../components/ui';
import { Icon } from '../components/Icon';
import { useApp } from '../hooks/useApp';
import { useLive } from '../hooks/useLive';
import { addPayment, loadBillingContext, removePayment, renewSubscription, statementFor, type BillingContext } from '../services/paymentService';
import { PAYMENT_METHODS, type PaymentMethod } from '../types';
import { formatDate, formatMonth, todayISO } from '../utils/dates';
import { AppError, type FieldErrors } from '../utils/errors';

export default function Subscriptions() {
  const { t, lang, fmtMoney } = useApp();
  const { data: ctx, error } = useLive(() => loadBillingContext(), []);
  const [q, setQ] = useState('');
  const [onlyDue, setOnlyDue] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  if (!ctx) return <Loading error={error} />;

  const today = todayISO();
  const needle = q.trim().toLowerCase();
  const rows = ctx.trainees
    .filter((x) => x.status === 'active' && (!needle || x.fullName.toLowerCase().includes(needle) || x.regNumber.toLowerCase().includes(needle)))
    .map((x) => ({ x, st: statementFor(x, ctx, today) }))
    .filter((r) => !onlyDue || r.st.outstanding > 0)
    .sort((a, b) => b.st.outstanding - a.st.outstanding || a.x.fullName.localeCompare(b.x.fullName, 'ar'));
  const total = rows.reduce((a, r) => a + r.st.outstanding, 0);
  const code = (id: string) => ctx.categories.find((c) => c.id === id)?.code ?? '—';

  return (
    <>
      <div className="page-head"><h1>{t('nav.subscriptions')}</h1><span className="pill-lg">{t('f.outstanding')}: <b>{fmtMoney(total)}</b></span></div>
      <div className="filters card">
        <div className="search"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('trainees.searchPh')} aria-label={t('common.search')} /></div>
        <label className="check"><input type="checkbox" checked={onlyDue} onChange={(e) => setOnlyDue(e.target.checked)} /> {t('subs.onlyDue')}</label>
      </div>
      {rows.length === 0 && <Empty text={t('common.noData')} />}
      <div className="list">
        {rows.map(({ x, st }) => {
          const ok = st.paidThrough !== null && st.paidThrough >= today;
          return (
            <button className="row card click" key={x.id} onClick={() => setOpenId(x.id)}>
              <div className="grow">
                <b>{x.fullName}</b>
                <small>{x.regNumber} · {code(x.categoryId)} · {fmtMoney(st.fee)} / {t('common.month')}</small>
                <small>{t('subs.paidThrough')}: {st.paidThrough ? formatDate(st.paidThrough, lang) : '—'}</small>
              </div>
              <div className="amount">
                <b className={st.outstanding > 0 ? 'due' : ''}>{fmtMoney(st.outstanding)}</b>
                <span className={`badge ${ok ? 'ok' : 'expired'}`}>{t(ok ? 'subs.status.ok' : 'subs.status.expired')}</span>
              </div>
            </button>
          );
        })}
      </div>
      {openId && <Billing id={openId} ctx={ctx} onClose={() => setOpenId(null)} />}
    </>
  );
}

function Billing({ id, ctx, onClose }: { id: string; ctx: BillingContext; onClose: () => void }) {
  const { t, lang, toast, errMsg, fmtMoney } = useApp();
  const x = ctx.trainees.find((y) => y.id === id);
  const [selMonth, setSelMonth] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState('');
  const [count, setCount] = useState('1');
  const [errors, setErrors] = useState<FieldErrors>({});
  if (!x) return null;

  const st = statementFor(x, ctx);
  const payable = st.months.filter((m) => m.remaining > 0);
  const cur = payable.find((m) => m.month === selMonth) ?? payable[0];
  const amt = amount === '' ? (cur ? String(cur.remaining) : '') : amount;
  const history = ctx.payments.filter((p) => p.traineeId === id).sort((a, b) => b.paidAt.localeCompare(a.paidAt));

  async function pay() {
    if (!cur) return;
    setErrors({});
    try {
      await addPayment({ traineeId: id, month: cur.month, amount: Number(amt), method, note });
      toast(t('subs.paid'));
      setAmount('');
      setNote('');
    } catch (e) {
      if (e instanceof AppError) setErrors(e.fields);
      toast(errMsg(e), 'warn');
    }
  }
  async function renew() {
    try {
      const r = await renewSubscription(id, Number(count), method);
      toast(`${t('subs.renewed')} (${r.length})`);
    } catch (e) {
      toast(errMsg(e), 'warn');
    }
  }
  async function del(pid: string) {
    if (!window.confirm(t('subs.removeConfirm'))) return;
    try {
      await removePayment(pid);
    } catch (e) {
      toast(errMsg(e), 'warn');
    }
  }

  return (
    <Modal title={x.fullName} onClose={onClose} wide>
      <div className="chips">
        <span className="badge">{t('f.monthlyFee')}: {fmtMoney(st.fee)}</span>
        <span className="badge">{t('f.paid')}: {fmtMoney(st.totalPaid)}</span>
        <span className="badge gold">{t('f.outstanding')}: {fmtMoney(st.outstanding)}</span>
        <span className="badge">{t('subs.paidThrough')}: {st.paidThrough ? formatDate(st.paidThrough, lang) : '—'}</span>
      </div>

      <div className="cols">
        <section className="card flat">
          <h2>{t('subs.register')}</h2>
          {payable.length === 0 ? <p className="muted">{t('subs.allPaid')}</p> : (
            <div className="form">
              <label className="field"><span>{t('f.month')}</span>
                <select value={cur?.month ?? ''} onChange={(e) => { setSelMonth(e.target.value); setAmount(''); }}>
                  {payable.map((m) => <option key={m.month} value={m.month}>{formatMonth(m.month, lang)}{m.future ? ` (${t('subs.future')})` : ''} — {fmtMoney(m.remaining)}</option>)}
                </select>
              </label>
              <label className="field"><span>{t('f.amount')}</span>
                <input type="number" min="0" step="any" dir="ltr" value={amt} onChange={(e) => setAmount(e.target.value)} />
                {errors.amount && <small className="err">⚠ {t(errors.amount)}</small>}
              </label>
              <label className="field"><span>{t('f.method')}</span>
                <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>{PAYMENT_METHODS.map((m) => <option key={m} value={m}>{t(`method.${m}`)}</option>)}</select>
              </label>
              <label className="field"><span>{t('f.note')}</span><input value={note} onChange={(e) => setNote(e.target.value)} /></label>
              <button className="btn primary" onClick={pay}>{t('subs.register')}</button>
            </div>
          )}
        </section>
        <section className="card flat">
          <h2>{t('subs.renew')}</h2>
          <p className="muted">{t('subs.renewHint')}</p>
          <div className="form">
            <label className="field"><span>{t('subs.renewMonths')}</span>
              <select value={count} onChange={(e) => setCount(e.target.value)}>{[1, 2, 3, 6, 9, 12].map((n) => <option key={n} value={n}>{n}</option>)}</select>
            </label>
            <button className="btn gold" onClick={renew} disabled={payable.length === 0}>{t('subs.renew')}</button>
          </div>
        </section>
      </div>

      <h2>{t('subs.statement')}</h2>
      <div className="table-wrap"><table>
        <thead><tr><th>{t('f.month')}</th><th>{t('subs.due')}</th><th>{t('f.paid')}</th><th>{t('f.outstanding')}</th></tr></thead>
        <tbody>{st.months.map((m) => (
          <tr key={m.month} className={m.future ? 'future' : ''}>
            <td>{formatMonth(m.month, lang)}</td><td>{fmtMoney(m.due)}</td><td>{fmtMoney(m.paid)}</td>
            <td>{m.remaining > 0 ? <b className={m.future ? '' : 'due'}>{fmtMoney(m.remaining)}</b> : <span className="badge ok">✓</span>}</td>
          </tr>
        ))}</tbody>
      </table></div>

      <h2>{t('subs.history')}</h2>
      {history.length === 0 ? <p className="muted">{t('common.noData')}</p> : (
        <div className="table-wrap"><table>
          <thead><tr><th>{t('f.date')}</th><th>{t('f.month')}</th><th>{t('f.amount')}</th><th>{t('f.method')}</th><th /></tr></thead>
          <tbody>{history.map((p) => (
            <tr key={p.id}><td>{formatDate(p.paidAt, lang)}</td><td>{formatMonth(p.month, lang)}</td><td>{fmtMoney(p.amount)}</td><td>{t(`method.${p.method}`)}</td>
              <td><button className="icon-btn" aria-label={t('common.delete')} onClick={() => del(p.id)}><Icon name="x" size={16} /></button></td></tr>
          ))}</tbody>
        </table></div>
      )}
    </Modal>
  );
}
