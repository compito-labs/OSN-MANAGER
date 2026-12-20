import { useEffect, type ReactNode } from 'react';
import { useApp } from '../hooks/useApp';
import { usePwaUpdate } from '../hooks/usePwa';
import { ROUTES, type Route } from '../hooks/useRoute';
import { Icon } from './Icon';

const ICONS: Record<Route, string> = {
  dashboard: 'home',
  trainees: 'users',
  categories: 'layers',
  attendance: 'calendar',
  subscriptions: 'card',
  cards: 'id',
  reports: 'file',
  settings: 'sliders',
};

export default function Layout({ route, children }: { route: Route; children: ReactNode }) {
  const { t, settings, updateSettings, toast } = useApp();
  const pwa = usePwaUpdate();
  const dark = document.documentElement.dataset.theme === 'dark';

  useEffect(() => {
    if (pwa.offlineReady) toast(t('pwa.offlineReady'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pwa.offlineReady]);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img src="./icon.svg" alt="" />
          <div>OSN MANAGER<small>{settings.academyName}</small></div>
        </div>
        <div className="spacer" />
        <span className="pill" title={t('settings.localText')}>{t('app.local')}</span>
        <button className="icon-btn light" onClick={() => updateSettings({ theme: dark ? 'light' : 'dark' })} aria-label={t('settings.theme')}>
          <Icon name={dark ? 'sun' : 'moon'} />
        </button>
      </header>
      <nav className="nav" aria-label="main">
        {ROUTES.map((r) => (
          <a key={r} href={`#/${r}`} className={route === r ? 'on' : ''} aria-current={route === r ? 'page' : undefined}>
            <Icon name={ICONS[r]} size={22} />
            <span>{t(`nav.${r}`)}</span>
          </a>
        ))}
      </nav>
      <main className="main">
        {pwa.needRefresh && (
          <div className="banner no-print">
            <span>{t('pwa.update')}</span>
            <button className="btn gold" onClick={pwa.update}>{t('pwa.refresh')}</button>
            <button className="btn ghost" onClick={pwa.dismiss}>{t('common.close')}</button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
