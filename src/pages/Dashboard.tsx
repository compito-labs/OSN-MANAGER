import { Loading, StatCard } from '../components/ui';
import { useApp } from '../hooks/useApp';
import { useLive } from '../hooks/useLive';
import { getDashboard } from '../services/statsService';
import { ATTENDANCE_STATUSES } from '../types';
import { locale } from '../utils/dates';

export default function Dashboard() {
  const { t, lang, fmtMoney } = useApp();
  const { data: d, error } = useLive(() => getDashboard(), []);
  if (!d) return <Loading error={error} />;
  const max = Math.max(1, ...d.byCategory.map((x) => x.count));
  return (
    <>
      <h1>{t('nav.dashboard')}</h1>
      <div className="grid stats">
        <StatCard label={t('dash.total')} value={d.total} sub={`${t('dash.archived')}: ${d.archived}`} />
        <StatCard label={t('dash.active')} value={d.active} tone="sky" />
        <StatCard label={t('dash.todayAttendance')} value={`${d.today.present + d.today.late} / ${d.todayExpected}`} sub={`${t('dash.marked')}: ${d.todayMarked}`} />
        <StatCard label={t('dash.monthRevenue')} value={fmtMoney(d.monthRevenue)} tone="gold" />
        <StatCard label={t('dash.unpaid')} value={fmtMoney(d.outstanding)} sub={`${d.debtors} ${t('dash.debtors')}`} tone="ink" />
      </div>

      <div className="grid two">
        <section className="card">
          <h2>{t('dash.byCategory')}</h2>
          {d.byCategory.length === 0 && <p className="muted">{t('common.noData')}</p>}
          {d.byCategory.map(({ category, count }) => (
            <div className="bar-row" key={category.id}>
              <span>{category.code}</span>
              <div className="bar"><i style={{ inlineSize: `${(count / max) * 100}%` }} /></div>
              <b>{count}</b>
            </div>
          ))}
        </section>
        <section className="card">
          <h2>{t('dash.today')}</h2>
          <div className="chips">
            {ATTENDANCE_STATUSES.map((s) => (
              <span key={s} className={`badge att-${s}`}>{t(`att.${s}`)}: {d.today[s]}</span>
            ))}
          </div>
          <p className="muted">{t('dash.marked')}: {d.todayMarked} / {d.todayExpected}</p>
        </section>
      </div>

      <section className="card">
        <h2>{t('dash.recent')}</h2>
        {d.recent.length === 0 && <p className="muted">{t('dash.noActivity')}</p>}
        <ul className="timeline">
          {d.recent.map((a) => (
            <li key={a.id}>
              <b>{t(`act.${a.type}`)}</b> <span>{a.text}</span>
              <small>{new Date(a.at).toLocaleString(locale(lang))}</small>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
