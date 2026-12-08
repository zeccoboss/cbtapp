/**
 * @file Question list: the screen and all its states (loading, error, empty, list).
 * Location: src/pages/admin-questions/admin-questions.view.js
 *
 * The header, filters and pager are built once, so typing in the search box
 * never loses focus. Only the list area is redrawn when the state changes.
 */
import { escapeHtml } from '@src/utils/dom/escape-html.js';
import {
	STATUS_OPTIONS,
	PAGE_SIZE,
	pageCount,
	previewText,
	usageLabel,
} from './admin-questions.helpers.js';

/**
 * @typedef {Object} ListState
 * @property {'loading'|'ready'|'error'} status
 * @property {import('@src/services/api/question-admin.service.js').QuestionRow[]} items
 * @property {number} total
 * @property {number} page
 * @property {string|null} error
 * @property {string|null} busyId   question whose Retire/Restore is in flight
 */

/** @returns {{ el: HTMLElement, filters: HTMLFormElement, setSubjects: Function, setState: (patch: Partial<ListState>) => void }} */
export function AdminQuestionsView() {
	const el = document.createElement('section');
	el.className = 'aq';
	el.innerHTML = `
    <header class="aq__header">
      <div>
        <h1>Questions</h1>
        <p>Add, fix and retire exam questions.</p>
      </div>
      <a href="/admin/questions/new" data-navigo class="aq__btn aq__btn--primary">
        <i class="bi bi-plus-lg" aria-hidden="true"></i>
        <span>New question</span>
      </a>
    </header>

    <form class="aq__filters" data-filters role="search">
      <select name="subjectId" aria-label="Subject">
        <option value="">All subjects</option>
      </select>
      <select name="status" aria-label="Status">
        ${STATUS_OPTIONS.map((o) => `<option value="${o.value}">${o.label}</option>`).join('')}
      </select>
      <input type="search" name="search" placeholder="Search question or topic" aria-label="Search questions" autocomplete="off" />
    </form>

    <div data-body aria-live="polite"></div>

    <nav class="aq__pager" data-pager aria-label="Pages" hidden>
      <button type="button" class="aq__btn" data-page="prev"><i class="bi bi-chevron-left" aria-hidden="true"></i><span>Previous</span></button>
      <span data-page-label></span>
      <button type="button" class="aq__btn" data-page="next"><span>Next</span><i class="bi bi-chevron-right" aria-hidden="true"></i></button>
    </nav>
  `;

	const filters = el.querySelector('[data-filters]');
	const body = el.querySelector('[data-body]');
	const pager = el.querySelector('[data-pager]');
	const pageLabel = el.querySelector('[data-page-label]');
	const prevBtn = el.querySelector('[data-page="prev"]');
	const nextBtn = el.querySelector('[data-page="next"]');

	/** @type {ListState} */
	const state = {
		status: 'loading',
		items: [],
		total: 0,
		page: 1,
		error: null,
		busyId: null,
	};

	/** @param {Array<{ id: string, name: string }>} subjects */
	function setSubjects(subjects) {
		const select = filters.elements.subjectId;
		const keep = select.value;
		select.innerHTML =
			'<option value="">All subjects</option>' +
			subjects
				.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`)
				.join('');
		select.value = keep;
	}

	/** @param {import('@src/services/api/question-admin.service.js').QuestionRow} q */
	function renderRow(q) {
		const busy = state.busyId === q.id;
		return `
      <li class="aq__row${q.isActive ? '' : ' is-retired'}">
        <a class="aq__main" href="/admin/questions/${escapeHtml(q.id)}" data-navigo>
          <span class="aq__text">${escapeHtml(previewText(q.body))}</span>
          <span class="aq__meta">
            <span class="aq__tag">${escapeHtml(q.subjectName)}</span>
            <span class="aq__tag">${escapeHtml(q.topic)}</span>
            <span class="aq__tag">${escapeHtml(q.difficulty)}</span>
            ${q.isActive ? '' : '<span class="aq__tag aq__tag--retired">Retired</span>'}
            <span class="aq__used">${escapeHtml(usageLabel(q.timesUsed))}</span>
          </span>
        </a>
        <button type="button" class="aq__btn" data-toggle="${escapeHtml(q.id)}" data-active="${q.isActive}" ${busy ? 'disabled' : ''}>
          <i class="bi ${q.isActive ? 'bi-archive' : 'bi-arrow-counterclockwise'}" aria-hidden="true"></i>
          <span>${q.isActive ? 'Retire' : 'Restore'}</span>
        </button>
      </li>`;
	}

	function renderBody() {
		if (state.status === 'error') {
			body.innerHTML = `
        <div class="aq__note" role="alert">
          <p>${escapeHtml(state.error)}</p>
          <button type="button" class="aq__btn" data-retry>Try again</button>
        </div>`;
			return;
		}

		if (state.status === 'loading' && state.items.length === 0) {
			body.innerHTML = '<p class="aq__note">Loading questions…</p>';
			return;
		}

		if (state.items.length === 0) {
			body.innerHTML = '<p class="aq__note">No questions match these filters.</p>';
			return;
		}

		body.innerHTML = `<ul class="aq__list${state.status === 'loading' ? ' is-loading' : ''}">${state.items.map(renderRow).join('')}</ul>`;
	}

	function renderPager() {
		const pages = pageCount(state.total, PAGE_SIZE);
		pager.hidden = state.status === 'error' || state.total <= PAGE_SIZE;
		pageLabel.textContent = `Page ${state.page} of ${pages} · ${state.total} questions`;
		prevBtn.disabled = state.page <= 1;
		nextBtn.disabled = state.page >= pages;
	}

	/** @param {Partial<ListState>} patch */
	function setState(patch) {
		Object.assign(state, patch);
		body.setAttribute('aria-busy', String(state.status === 'loading'));
		renderBody();
		renderPager();
	}

	renderBody();

	return { el, filters, setSubjects, setState };
}
