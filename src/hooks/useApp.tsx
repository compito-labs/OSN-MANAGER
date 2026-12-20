import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { requestPersistence } from '../database';
import { translate } from '../i18n';
import { ensureSeed } from '../services/categoryService';
import { defaultSettings, getSettings, saveSettings } from '../services/settingsService';
import type { Lang, Settings, TFn } from '../types';
import { locale } from '../utils/dates';
import { AppError } from '../utils/errors';

type ToastKind = 'ok' | 'warn';
interface Ctx {
  settings: Settings;
  lang: Lang;
  t: TFn;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  toast: (msg: string, kind?: ToastKind) => void;
  fmtMoney: (n: number) => string;
  errMsg: (e: unknown) => string;
}

const AppCtx = createContext<Ctx | null>(null);

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error('AppProvider is missing');
  return c;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(defaultSettings());
  const [ready, setReady] = useState(false);
  const [fatal, setFatal] = useState<string | null>(null);
  const [toasts, setToasts] = useState<{ id: number; msg: string; kind: ToastKind }[]>([]);

  useEffect(() => {
    (async () => {
      try {
        await ensureSeed();
        setSettings(await getSettings());
        void requestPersistence();
        setReady(true);
      } catch (e) {
        setFatal(e instanceof Error ? e.message : String(e));
      }
    })();
  }, []);

  const lang = settings.lang;
  const t = useCallback<TFn>((k) => translate(lang, k), [lang]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && mq.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);

  const toast = useCallback((msg: string, kind: ToastKind = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((x) => [...x, { id, msg, kind }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), 4000);
  }, []);

  const updateSettings = useCallback(async (patch: Partial<Settings>) => {
    setSettings(await saveSettings(patch));
  }, []);

  const fmtMoney = useCallback(
    (n: number) => {
      try {
        return new Intl.NumberFormat(locale(lang), { style: 'currency', currency: settings.currency, maximumFractionDigits: 2 }).format(n);
      } catch {
        return `${n} ${settings.currency}`;
      }
    },
    [lang, settings.currency],
  );

  const errMsg = useCallback(
    (e: unknown) => (e instanceof AppError ? t(e.code) : `${t('err.generic')}: ${e instanceof Error ? e.message : String(e)}`),
    [t],
  );

  const value = useMemo(() => ({ settings, lang, t, updateSettings, toast, fmtMoney, errMsg }), [settings, lang, t, updateSettings, toast, fmtMoney, errMsg]);

  if (fatal) {
    return (
      <div className="splash">
        <h1>OSN MANAGER</h1>
        <p>{translate('ar', 'err.dbUnavailable')}</p>
        <small dir="ltr">{fatal}</small>
      </div>
    );
  }
  if (!ready) return <div className="splash"><h1>OSN MANAGER</h1></div>;

  return (
    <AppCtx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((x) => <div key={x.id} className={`toast ${x.kind}`}>{x.msg}</div>)}
      </div>
    </AppCtx.Provider>
  );
}
