/**
 * @file Admin overview: a few headline numbers.
 * Location: src/pages/admin/admin.page.js
 *
 * Route access is 'admin' (the guard does the real check; RLS backs it up).
 * Question management comes later; this page is the front door for it.
 */
import './admin.styles.css';
import { getOverview } from '@src/services/api/admin.service.js';
import { escapeHtml } from '@src/utils/dom/escape-html.js';

const TILES = [
	{ key: 'questions', label: 'Questions', icon: 'bi-patch-question' },
	{ key: 'users', label: 'Users', icon: 'bi-people' },
	{ key: 'sessions', label: 'Exams started', icon: 'bi-play-circle' },
	{ key: 'submitted', label: 'Exams submitted', icon: 'bi-check2-circle' },
];

/**
 * @param {Object} ctx - From mount.js.
 * @param {(fn: Function) => void} ctx.onDestroy
 * @returns {HTMLElement}
 */
export default function AdminPage({ onDestroy }) {
	const el = document.createElement('section');
	el.className = 'admin';
	el.innerHTML = `
    <header class="admin__header">
      <h1>Dashboard</h1>
      <p>A quick look at how ExamPrep is being used.</p>
    </header>
    <div data-body aria-live="polite"><p class="admin__note">Loading…</p></div>
  `;
	const body = el.querySelector('[data-body]');

	let destroyed = false;
	onDestroy(() => {
		destroyed = true;
	});

	getOverview()
		.then(({ data, error }) => {
			if (destroyed) return;
			if (error) {
				body.innerHTML = `<p class="admin__note" role="alert">${escapeHtml(error)}</p>`;
				return;
			}
			body.innerHTML = `<ul class="admin__tiles">${TILES.map(
				(t) => `
        <li class="admin__tile">
          <i class="bi ${t.icon}" aria-hidden="true"></i>
          <strong>${data[t.key]}</strong>
          <span>${t.label}</span>
        </li>`,
			).join('')}</ul>`;
		})
		.catch((error) => {
			console.error('Admin overview failed:', error);
			if (!destroyed) body.innerHTML = '<p class="admin__note" role="alert">Something went wrong. Please try again.</p>';
		});

	return el;
}
