import { useEffect, useState, type ChangeEvent } from 'react';
import { Icon } from '../components/Icon';
import { exportBackup, importBackup, parseBackup, resetAllData } from '../database/backup';
import { useApp } from '../hooks/useApp';
import { useInstall } from '../hooks/usePwa';
import { logActivity } from '../services/activityService';
import type { Lang, Theme } from '../types';
import { downloadFile } from '../utils/csv';
import { todayISO } from '../utils/dates';

export default function Settings() {
  const { t, settings, updateSettings, toast, errMsg } = useApp();
  const { canInstall, install } = useInstall();
  const [usage, setUsage] = useState<{ used: number; quota: number; persisted: boolean } | null>(null);
  useEffect(() => {
    (async () => {
      try {
        const e = await navigator.storage?.estimate?.();
        const persisted = (await navigator.storage?.persisted?.()) ?? false;
        if (e) setUsage({ used: e.usage ?? 0, quota: e.quota ?? 0, persisted });
      } catch {
        /* not supported */
      }
    })();
  }, []);

  const themes: Theme[] = ['system', 'light', 'dark'];
  const langs: Lang[] = ['ar', 'fr'];

  async function doExport() {
    try {
      const file = await exportBackup();
      downloadFile(`osn-backup-${todayISO()}.json`, JSON.stringify(file), 'application/json');
      await logActivity('backup.export', todayISO());
      toast(t('settings.backupDone'));
    } catch (e) {
      toast(errMsg(e), 'warn');
    }
  }
  async function doImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = parseBackup(await file.text());
      const msg = `${t('settings.restoreConfirm')}\n\n${t('nav.trainees')}: ${parsed.data.trainees.length}`;
      if (!window.confirm(msg)) return;
      await importBackup(parsed);
      toast(t('settings.restored'));
      setTimeout(() => window.location.reload(), 800);
    } catch (err) {
      toast(errMsg(err), 'warn');
    }
  }
  async function doReset() {
    if (window.prompt(t('settings.resetPrompt')) !== 'OSN') return;
    try {
      await resetAllData();
      window.location.reload();
    } catch (err) {
      toast(errMsg(err), 'warn');
    }
  }
  const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;

  return (
    <>
      <h1>{t('nav.settings')}</h1>

      <section className="card notice">
        <h2><Icon name="database" /> {t('settings.dataMode')}</h2>
        <p><span className="badge ok">{t('settings.localActive')}</span> {t('settings.localText')}</p>
        <p><span className="badge archived">{t('settings.cloudPlanned')}</span> {t('settings.cloudText')}</p>
        {usage && <p className="muted">{t('settings.storage')}: {mb(usage.used)} / {mb(usage.quota)} · {usage.persisted ? t('settings.persisted') : t('settings.notPersisted')}</p>}
      </section>

      <section className="card">
        <h2>{t('settings.appearance')}</h2>
        <div className="field"><span>{t('settings.theme')}</span>
          <div className="seg">{themes.map((x) => <button key={x} className={settings.theme === x ? 'on' : ''} onClick={() => updateSettings({ theme: x })}>{t(`settings.theme.${x}`)}</button>)}</div>
        </div>
        <div className="field"><span>{t('settings.language')}</span>
          <div className="seg">{langs.map((x) => <button key={x} className={settings.lang === x ? 'on' : ''} onClick={() => updateSettings({ lang: x })}>{t(`settings.lang.${x}`)}</button>)}</div>
          <small>{t('settings.langHint')}</small>
        </div>
        {canInstall && <button className="btn gold" onClick={install}><Icon name="download" /> {t('settings.install')}</button>}
      </section>

      <section className="card">
        <h2>{t('settings.backup')}</h2>
        <p className="muted">{t('settings.backupHint')}</p>
        <div className="actions start">
          <button className="btn primary" onClick={doExport}><Icon name="download" /> {t('settings.backupDownload')}</button>
          <label className="btn ghost"><Icon name="upload" /> {t('settings.restore')}<input type="file" accept="application/json,.json" hidden onChange={doImport} /></label>
        </div>
      </section>

      <section className="card danger">
        <h2>{t('settings.danger')}</h2>
        <p className="muted">{t('settings.resetHint')}</p>
        <button className="btn dark" onClick={doReset}>{t('settings.reset')}</button>
      </section>

      <p className="muted center">OSN MANAGER v1.0 · Olympic Sports Nedroma</p>
    </>
  );
}
