import type { ComponentType } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import Layout from './components/Layout';
import { useRoute, type Route } from './hooks/useRoute';
import Attendance from './pages/Attendance';
import Cards from './pages/Cards';
import Categories from './pages/Categories';
import Dashboard from './pages/Dashboard';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Subscriptions from './pages/Subscriptions';
import Trainees from './pages/Trainees';

const PAGES: Record<Route, ComponentType> = {
  dashboard: Dashboard,
  trainees: Trainees,
  categories: Categories,
  attendance: Attendance,
  subscriptions: Subscriptions,
  cards: Cards,
  reports: Reports,
  settings: Settings,
};

export default function App() {
  const route = useRoute();
  const Page = PAGES[route];
  return (
    <Layout route={route}>
      <ErrorBoundary key={route}>
        <Page />
      </ErrorBoundary>
    </Layout>
  );
}
