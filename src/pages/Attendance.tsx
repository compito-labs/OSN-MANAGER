import { useEffect, useState } from 'react';
import { Empty, Loading } from '../components/ui';
import { useApp } from '../hooks/useApp';
import { useLive } from '../hooks/useLive';
import { getAttendanceForDate, getAttendanceHistory, saveAttendance, summarize } from '../services/attendanceService';
import { listCategories } from '../services/categoryService';
import { listTrainees } from '../services/traineeService';
import { ATTENDANCE_STATUSES, type AttendanceRecord, type AttendanceStatus } from '../types';
import { formatDate, todayISO } from '../utils/dates';

export default function Attendance() {
  const { t } = useApp();
  const [tab, setTab] = useState<'mark' | 'history'>('mark');
  return (
    <>
      <h1>{t('nav.attendance')}</h1>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'mark'} className={tab === 'mark' ? 'on' : ''} onClick={() => setTab('mark')}>{t('attendance.mark')}</button>
        <button role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>{t('attendance.history')}</button>
      </div>
      {tab === 'mark' ? <Mark /> : <History />}
    </>
  );
}

function Mark() {
  const { t, toast, errMsg } = useApp();
  const [date, setDate] = useState(todayISO());
  const [catId, setCatId] = useState('');
  const { data, error } = useLive(
    async () => ({ trainees: await listTrainees(), cats: await listCategories(), saved: await getAttendanceForDate(date) }),
    [date],
  );
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({});
  const [dirty, setDirty] = useState(false);
  const saved = data?.saved;
  useEffect(() => {
    const m: Record<string, AttendanceStatus> = {};
    saved?.forEach((r) => {
      m[r.traineeId] = r.status;
    });
    setMarks(m);
    setDirty(false);
  }, [saved]);
  if (!data) return <Loading error={error} />;

  const cats = data.cats.filter((c) => c.active);
  const cid = catId || cats[0]?.id || '';
  const code = cats.find((c) => c.id === cid)?.code ?? '';
  const list = data.trainees.filter((x) => x.status === 'active' && x.categoryId === cid);
  const counts = summarize(list.filter((x) => marks[x.id]).map((x) => ({ status: marks[x.id] }) as AttendanceRecord));

  function mark(id: string, s: AttendanceStatus) {
    setMarks((m) => ({ ...m, [id]: s }));
    setDirty(true);
  }
  async function save() {
    const entries = list.filter((x) => marks[x.id]).map((x) => ({ traineeId: x.id, status: marks[x.id] }));
    try {
      const n = await saveAttendance(date, cid, entries, code);
      toast(`${t('attendance.saved')} (${n})`);
      setDirty(false);
    } catch (e) {
      toast(errMsg(e), 'warn');
    }
  }

  return (
    <>
      <div className="filters card">
        <label className="field inline"><span>{t('f.date')}</span><input type="date" value={date} max={todayISO()} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>
        <label className="field inline"><span>{t('f.category')}</span>
          <select value={cid} onChange={(e) => setCatId(e.target.value)}>{cats.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select>
        </label>
        <button className="btn ghost" onClick={() => list.forEach((x) => mark(x.id, 'present'))} disabled={!list.length}>{t('attendance.allPresent')}</button>
      </div>

      {list.length === 0 ? <Empty text={t('attendance.noTrainees')} /> : (
        <>
          <div className="chips">
            {ATTENDANCE_STATUSES.map((s) => <span key={s} className={`badge att-${s}`}>{t(`att.${s}`)}: {counts[s]}</span>)}
            <span className="badge">{t('attendance.unmarked')}: {list.length - counts.total}</span>
          </div>
          <div className="list">
            {list.map((x) => (
              <div className="row card wrap" key={x.id}>
                <div className="grow"><b>{x.fullName}</b><small dir="ltr">{x.regNumber}</small></div>
                <div className="seg" role="group" aria-label={x.fullName}>
                  {ATTENDANCE_STATUSES.map((s) => (
                    <button key={s} className={`att-${s}${marks[x.id] === s ? ' on' : ''}`} aria-pressed={marks[x.id] === s} onClick={() => mark(x.id, s)}>{t(`att.${s}`)}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="sticky-actions">
            <button className="btn primary" onClick={save} disabled={!dirty && counts.total === 0}>{t('attendance.save')}{dirty ? ' •' : ''}</button>
          </div>
        </>
      )}
    </>
  );
}

function History() {
  const { t, lang } = useApp();
  const [id, setId] = useState('');
  const { data: trainees, error } = useLive(() => listTrainees(), []);
  const { data: rows } = useLive(() => (id ? getAttendanceHistory(id) : Promise.resolve([] as AttendanceRecord[])), [id]);
  if (!trainees) return <Loading error={error} />;
  const s = summarize(rows ?? []);
  return (
    <>
      <div className="filters card">
        <label className="field inline grow"><span>{t('attendance.selectTrainee')}</span>
          <select value={id} onChange={(e) => setId(e.target.value)}>
            <option value="">—</option>
            {trainees.map((x) => <option key={x.id} value={x.id}>{x.fullName} ({x.regNumber})</option>)}
          </select>
        </label>
      </div>
      {id && (
        <>
          <div className="chips">
            {ATTENDANCE_STATUSES.map((k) => <span key={k} className={`badge att-${k}`}>{t(`att.${k}`)}: {s[k]}</span>)}
            <span className="badge">{t('f.sessions')}: {s.total}</span>
          </div>
          {(rows ?? []).length === 0 ? <Empty text={t('common.noData')} /> : (
            <div className="table-wrap card"><table><thead><tr><th>{t('f.date')}</th><th>{t('f.status')}</th></tr></thead>
              <tbody>{(rows ?? []).map((r) => <tr key={r.id}><td>{formatDate(r.date, lang)}</td><td><span className={`badge att-${r.status}`}>{t(`att.${r.status}`)}</span></td></tr>)}</tbody></table></div>
          )}
        </>
      )}
    </>
  );
}
