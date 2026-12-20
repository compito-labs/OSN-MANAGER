import { useState } from 'react';
import { Icon } from '../components/Icon';
import { Empty, Loading } from '../components/ui';
import { useApp } from '../hooks/useApp';
import { useLive } from '../hooks/useLive';
import { listCategories } from '../services/categoryService';
import { attendanceReport, outstandingReport, paymentsReport, traineesReport, type ReportTable } from '../services/reportService';
import { formatDate, todayISO } from '../utils/dates';
import { downloadFile, toCsv } from '../utils/csv';

type Kind = 'trainees' | 'attendance' | 'payments' | 'outstanding';
const KINDS: Kind[] = ['trainees', 'attendance', 'payments', 'outstanding'];

export default function Reports() {
  const { t, lang, settings, fmtMoney } = useApp();
  const [kind, setKind] = useState<Kind>('trainees');
  const [from, setFrom] = useState(settings.seasonStart);
  const [to, setTo] = useState(todayISO());
  const [cat, setCat] = useState('');
  const [status, setStatus] = useState('');
  const { data: cats } = useLive(() => listCategories(), []);
  const { data: table, error } = useLive<ReportTable>(() => {
    const rc = { t, lang };
    if (kind === 'trainees') return traineesReport(rc, cat, status);
    if (kind === 'attendance') return attendanceReport(rc, from, to, cat);
    if (kind === 'payments') return paymentsReport(rc, from, to);
    return outstandingReport(rc);
  }, [kind, from, to, cat, status, lang]);
  if (!cats) return <Loading error={error} />;

  const fmt = (v: string | number, i: number) => (kind === 'payments' && i === 4) || (kind === 'outstanding' && i >= 3) ? (v === '' ? '' : fmtMoney(Number(v))) : v;
  const needsRange = kind === 'attendance' || kind === 'payments';
  return (
    <>
      <h1 className="no-print">{t('nav.reports')}</h1>
      <div className="tabs no-print" role="tablist">
        {KINDS.map((k) => <button key={k} role="tab" aria-selected={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{t(`reports.${k}`)}</button>)}
      </div>
      <div className="filters card no-print">
        {needsRange && (
          <>
            <label className="field inline"><span>{t('reports.from')}</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
            <label className="field inline"><span>{t('reports.to')}</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          </>
        )}
        {(kind === 'trainees' || kind === 'attendance') && (
          <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label={t('f.category')}>
            <option value="">{t('common.all')} — {t('f.category')}</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
          </select>
        )}
        {kind === 'trainees' && (
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('f.status')}>
            <option value="">{t('common.all')}</option>
            <option value="active">{t('status.active')}</option>
            <option value="archived">{t('status.archived')}</option>
          </select>
        )}
        <div className="spacer" />
        <button className="btn ghost" disabled={!table} onClick={() => table && downloadFile(`osn-${kind}-${todayISO()}.csv`, toCsv(table.headers, table.rows), 'text/csv;charset=utf-8')}><Icon name="download" /> {t('reports.exportCsv')}</button>
        <button className="btn primary" disabled={!table} onClick={() => window.print()}><Icon name="file" /> {t('reports.exportPdf')}</button>
      </div>
      <p className="muted no-print">{t('reports.pdfHint')}</p>

      {!table ? <Loading error={error} /> : (
        <section className="print-area card">
          <div className="print-head"><h2>{settings.academyName} — {table.title}</h2><small>{formatDate(todayISO(), lang)}{needsRange ? ` · ${formatDate(from, lang)} → ${formatDate(to, lang)}` : ''}</small></div>
          {table.rows.length === 0 ? <Empty text={t('common.noData')} /> : (
            <div className="table-wrap"><table>
              <thead><tr>{table.headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{fmt(c, j)}</td>)}</tr>)}</tbody>
            </table></div>
          )}
        </section>
      )}
    </>
  );
}
