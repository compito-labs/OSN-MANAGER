import { useEffect, useState } from 'react';

export const ROUTES = ['dashboard', 'trainees', 'categories', 'attendance', 'subscriptions', 'cards', 'reports', 'settings'] as const;
export type Route = (typeof ROUTES)[number];

function parse(): Route {
  const h = window.location.hash.replace(/^#\/?/, '');
  return (ROUTES as readonly string[]).includes(h) ? (h as Route) : 'dashboard';
}

/** Hash routing: works on any static host without server rewrites. */
export function useRoute(): Route {
  const [r, setR] = useState<Route>(parse);
  useEffect(() => {
    const h = () => setR(parse());
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  return r;
}
