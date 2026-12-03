/**
 * @file History view: loading, error, empty and list states.
 * Location: src/pages/history/history.view.js
 */
import { escapeHtml } from '@src/utils/dom/escape-html.js';
import { examTitle } from '@src/utils/format/exam-title.js';
import { formatDate } from '@src/utils/format/date.js';

/** Where a session link goes: finished exams to results, unfinished back into the exam. */
const hrefFor = (s) => (s.status === 'submitted' ? `/results/${s.id}` : `/exam/${s.id}`);

const totalOf = (subjects) =>
	subjects.reduce(
		(sum, s) => ({ score: sum.score + (s.score ?? 0), max: sum.max + (s.maxScore ?? 0) }),
		{ score: 0, max: 0 },
	);

const card = (s) => {
	const done = s.status === 'submitted';
	const { score, max } = totalOf(s.subjects);
	const percent = max ? Math.round((score / max) * 100) : 0;

	return `
    <li>
      <a class="history__card" href="${hrefFor(s)}" data-navigo>
        <div class="history__top">
          <strong>${escapeHtml(examTitle(s.examType))}</strong>
          <span class="history__badge${done ? '' : ' history__badge--open'}">${done ? 'Submitted' : 'In progress'}</span>
        </div>
        <p class="history__meta">${escapeHtml(formatDate(s.startedAt))}</p>
        <p class="history__subjects">${s.subjects.map((x) => escapeHtml(x.name)).join(' · ')}</p>
        ${done ? `<p class="history__score">${score}/${max} <span>(${percent}%)</span></p>` : '<p class="history__score history__score--resume">Tap to continue</p>'}
      </a>
    </li>`;
};

export function HistoryView() {
	const el = document.createElement('section');
	el.className = 'history';
	el.innerHTML = `
    <header class="history__header">
      <h1>History</h1>
      <p>Every exam you've started, newest first.</p>
    </header>
    <div data-body aria-live="polite"></div>
  `;

	const body = el.querySelector('[data-body]');

	/** @param {{ status: 'loading'|'error'|'ready', error?: string, sessions?: any[] }} state */
	const setState = ({ status, error = '', sessions = [] }) => {
		if (status === 'loading') {
			body.innerHTML = '<p class="history__note">Loading…</p>';
		} else if (status === 'error') {
			body.innerHTML = `<p class="history__note" role="alert">${escapeHtml(error)}</p>`;
		} else if (!sessions.length) {
			body.innerHTML = `
        <div class="history__empty">
          <i class="bi bi-clock-history" aria-hidden="true"></i>
          <p>No exams yet.</p>
          <a href="/subjects" data-navigo class="btn btn--primary">Start practising</a>
        </div>`;
		} else {
			body.innerHTML = `<ul class="history__list">${sessions.map(card).join('')}</ul>`;
		}
	};

	return { el, setState };
}
