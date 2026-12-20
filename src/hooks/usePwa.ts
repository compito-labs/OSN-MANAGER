import { useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface InstallEvent extends Event {
  prompt(): Promise<void>;
}

/** Android/desktop Chrome install prompt (not available on iOS Safari: use Share > Add to Home Screen). */
export function useInstall() {
  const [ev, setEv] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      e.preventDefault();
      setEv(e as InstallEvent);
    };
    const done = () => setEv(null);
    window.addEventListener('beforeinstallprompt', on);
    window.addEventListener('appinstalled', done);
    return () => {
      window.removeEventListener('beforeinstallprompt', on);
      window.removeEventListener('appinstalled', done);
    };
  }, []);
  return {
    canInstall: ev !== null,
    install: async () => {
      if (!ev) return;
      await ev.prompt();
      setEv(null);
    },
  };
}

/** Registers the service worker once and exposes "new version available" state. */
export function usePwaUpdate() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const updater = useRef<((reload?: boolean) => Promise<void>) | undefined>(undefined);
  useEffect(() => {
    updater.current = registerSW({
      immediate: true,
      onNeedRefresh: () => setNeedRefresh(true),
      onOfflineReady: () => setOfflineReady(true),
    });
  }, []);
  return { needRefresh, offlineReady, update: () => void updater.current?.(true), dismiss: () => setNeedRefresh(false) };
}
