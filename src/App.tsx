import { useCallback, useEffect, useState } from 'react';
import { all, exportData, importData } from './database/db';
import type { Attendance, Trainee } from './types';
import Dashboard from './pages/Dashboard';
import Trainees from './pages/Trainees';
import AttendancePage from './pages/Attendance';

export default function App() {
  const [tab, setTab] = useState('home');
  const [trainees, setTrainees] = useState<Trainee[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [error, setError] = useState('');
  const [dark, setDark] = useState(matchMedia('(prefers-color-scheme: dark)').matches);

  const reload = useCallback(async () => {
    try {
      setTrainees(await all('trainees'));
      setAttendance(await all('attendance'));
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
        {tab === 'home' && <Dashboard trainees={trainees} attendance={attendance} />}
        {tab === 'trainees' && <Trainees trainees={trainees} attendance={attendance} reload={reload} />}
        {tab === 'attendance' && <AttendancePage trainees={trainees} attendance={attendance} reload={reload} />}
        {tab === 'backup' && (
          <section className="card">
            <p>البيانات محفوظة على هذا الجهاز فقط ولا تتم مزامنتها.</p>
            <button onClick={backup}>تصدير نسخة JSON</button>
            <label>استيراد نسخة<input type="file" accept=".json" onChange={e => restore(e.target.files?.[0])} /></label>
          </section>
        )}
      </main>
      <nav>
        {[['home', 'الرئيسية'], ['trainees', 'المتدربون'], ['attendance', 'الحضور'], ['backup', 'النسخ']].map(([id, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
    </>
  );
}
