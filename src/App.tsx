import { useCallback, useEffect, useState } from 'react';
import { all, exportData, importData } from './database/db';
import type { Attendance, Payment, Setting, Trainee } from './types';
import type { Prices } from './utils/finance';
import Dashboard from './pages/Dashboard';
import Trainees from './pages/Trainees';
import AttendancePage from './pages/Attendance';
import Subscriptions from './pages/Subscriptions';

export default function App() {
  const [tab, setTab] = useState('home');
  const [trainees, setTrainees] = useState<Trainee[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [settings, setSettings] = useState<Setting[]>([]);
  const [error, setError] = useState('');
  const [dark, setDark] = useState(matchMedia('(prefers-color-scheme: dark)').matches);
  const prices: Prices = Object.fromEntries(settings.filter(s => s.id.startsWith('price:')).map(s => [s.id.slice(6), s.value]));

  const reload = useCallback(async () => {
    try {
      const [t, a, p, s] = await Promise.all([all('trainees'), all('attendance'), all('payments'), all('settings')]);
      setTrainees(t); setAttendance(a); setPayments(p); setSettings(s);
    } catch (e) { setError(String(e)); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; }, [dark]);

  async function backup() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([await exportData()], { type: 'application/json' }));
    a.download = `osn-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  }
  async function restore(file?: File) {
    if (!file || !confirm('سيتم استبدال كل البيانات الحالية. متابعة؟')) return;
    try { await importData(await file.text()); await reload(); setError(''); }
    catch (e) { setError(String(e)); }
  }

  return (
    <>
      <header><b>OSN <span>MANAGER</span></b><button onClick={() => setDark(!dark)}>{dark ? '☀️' : '🌙'}</button></header>
      <main>
        {error && <p className="card">{error}</p>}
        {tab === 'home' && <Dashboard trainees={trainees} attendance={attendance} payments={payments} prices={prices} />}
        {tab === 'trainees' && <Trainees trainees={trainees} attendance={attendance} reload={reload} />}
        {tab === 'attendance' && <AttendancePage trainees={trainees} attendance={attendance} reload={reload} />}
        {tab === 'money' && <Subscriptions trainees={trainees} payments={payments} prices={prices} reload={reload} />}
        {tab === 'backup' && (
          <section className="card">
            <p>البيانات محفوظة على هذا الجهاز فقط ولا تتم مزامنتها.</p>
            <button onClick={backup}>تصدير نسخة JSON</button>
            <label>استيراد نسخة<input type="file" accept=".json" onChange={e => restore(e.target.files?.[0])} /></label>
          </section>
        )}
      </main>
      <nav>
        {[['home', 'الرئيسية'], ['trainees', 'المتدربون'], ['attendance', 'الحضور'], ['money', 'الاشتراكات'], ['backup', 'النسخ']].map(([id, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
    </>
  );
}
