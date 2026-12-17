import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/app.css';

createRoot(document.getElementById('root')!).render(<App />);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js').then(reg => {
    const offer = () => {
      if (reg.waiting && confirm('يتوفر تحديث. تطبيقه الآن؟')) {
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
        reg.waiting.postMessage('skip');
      }
    };
    offer();
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => w.state === 'installed' && offer());
    });
  });
  const urls = [...document.querySelectorAll<HTMLElement>('script[src],link[href]')]
    .map(e => (e as HTMLScriptElement).src || (e as HTMLLinkElement).href);
  caches.open('osn-v1').then(c => c.addAll(urls)).catch(console.error);
}
