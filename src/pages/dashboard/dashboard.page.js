/**
 * @file Student dashboard: headline numbers, recent exams, subject averages.
 * Location: src/pages/dashboard/dashboard.page.js
 *
 * Route: /dashboard. History comes from the database (getHistory), so it is
 * the same on every device. Only the "exam in progress" banner reads the
 * store, because an unfinished exam lives in this browser.
 */
import './dashboard.styles.css';
import store from '@src/store/app.store.js';
import { getHistory } from '@src/services/api/exam.service.js';
import { DashboardView } from './dashboard.view.js';
import { dashboardEvents } from './dashboard.events.js';
import { buildDashboard } from './dashboard.helpers.js';

/**
 * @param {Object} ctx - From mount.js.
 * @param {(fn: Function) => void} ctx.onDestroy
 * @returns {Promise<HTMLElement>}
 */
export default async function DashboardPage({ onDestroy }) {
  const view = DashboardView();
  let destroyed = false;

  const load = async () => {
    view.setState({ status: 'loading' });

    const { data, error } = await getHistory();
    if (destroyed) return;

    if (error) {
      view.setState({ status: 'error', message: error });
      return;
    }

    view.setState({
      status: 'ready',
      dashboard: buildDashboard(data),
      hasActiveExam: store.hasActiveSession,
    });
  };

  onDestroy(dashboardEvents(view.el, { onRetry: load }));
  onDestroy(() => {
    destroyed = true;
  });

  load(); // not awaited: the skeleton shows straight away while data loads

  return view.el;
}
