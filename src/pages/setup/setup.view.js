/**
 * @file Exam setup view: every state of the page.
 * Location: src/pages/setup/setup.view.js
 *
 * States: loading, error, empty (no saved subjects), ready.
 * "ready" draws a shell once (exam cards, options, bottom bar). Picking an
 * exam then refills only the subject list, so focus stays on the exam card.
 *
 * Knows about the DOM, nothing about Supabase or the store.
 */
import { escapeHtml } from '@src/utils/dom/escape-html.js';
import {
	FREE_PRACTICE,
	QUESTION_CHOICES,
	DURATION_CHOICES,
	examMeta,
	formatDuration,
} from './setup.helpers.js';

/** @typedef {import('@src/services/api/catalog.service.js').ExamType} ExamType */

// ── Small templates ─────────────────────────────────────────────────────────

/** @param {ExamType} examType */
const examCard = (examType) => `
  <label class="setup__exam">
    <input class="setup__input" type="radio" name="exam"
      value="${escapeHtml(examType.code)}" ${examType.isActive ? '' : 'disabled'} />
    <span class="setup__exam-name">${escapeHtml(examType.name)}</span>
    <span class="setup__exam-meta">${examType.isActive ? escapeHtml(examMeta(examType)) : 'Coming soon'}</span>
  </label>`;

const FREE_CARD = `
  <label class="setup__exam">
    <input class="setup__input" type="radio" name="exam" value="${FREE_PRACTICE}" />
    <span class="setup__exam-name">Free practice</span>
    <span class="setup__exam-meta">Your subjects, your pace</span>
  </label>`;

/** @param {{ id: string, name: string, compulsory: boolean, checked: boolean }} item */
const subjectCard = (item) => `
  <li>
    <label class="setup__card">
      <input class="setup__input" type="checkbox" name="subject"
        value="${escapeHtml(item.id)}"
        ${item.checked ? 'checked' : ''} ${item.compulsory ? 'disabled' : ''} />
      <i class="bi bi-circle" aria-hidden="true"></i>
      <i class="bi bi-check-circle-fill" aria-hidden="true"></i>
      <span class="setup__card-name">${escapeHtml(item.name)}</span>
      ${item.compulsory ? '<span class="setup__tag">Compulsory</span>' : ''}
    </label>
  </li>`;

/** @param {number[]} values @param {number} current @param {(n: number) => string} label */
const options = (values, current, label) =>
	values
		.map((n) => `<option value="${n}" ${n === current ? 'selected' : ''}>${label(n)}</option>`)
		.join('');

const SKELETON = `
  <div class="setup__skeleton" aria-hidden="true">
    <div class="setup__bone setup__bone--label"></div>
    <div class="setup__exams">${'<div class="setup__bone setup__bone--exam"></div>'.repeat(4)}</div>
    <div class="setup__bone setup__bone--label"></div>
    <div class="setup__grid">${'<div class="setup__bone setup__bone--card"></div>'.repeat(4)}</div>
  </div>
  <p class="setup__sr" role="status">Loading exam setup…</p>`;

// ── View ────────────────────────────────────────────────────────────────────

export function SetupView() {
	const el = document.createElement('section');
	el.className = 'setup';

	el.innerHTML = `
    <header class="setup__header">
      <h1>Set up your exam</h1>
      <p>Choose an exam, then the subjects you want to sit.</p>
    </header>
    <div class="setup__body" data-body></div>
  `;

	const body = el.querySelector('[data-body]');
	let starting = false;
	let canStart = false;

	const find = (selector) => body.querySelector(selector);

	/**
	 * @param {{ examTypes: ExamType[], hasActiveSession: boolean, questionsPerSubject: number, durationMinutes: number }} data
	 */
	const renderShell = ({ examTypes, hasActiveSession, questionsPerSubject, durationMinutes }) => {
		body.innerHTML = `
      ${
				hasActiveSession
					? `<div class="setup__notice">
              <i class="bi bi-hourglass-split" aria-hidden="true"></i>
              <p>You have an exam in progress.</p>
              <a href="/exam" data-navigo class="setup__link">Resume</a>
            </div>`
					: ''
			}

      <form class="setup__form" novalidate>
        <fieldset class="setup__group">
          <legend class="setup__label">Exam</legend>
          <div class="setup__exams">
            ${examTypes.map(examCard).join('')}
            ${FREE_CARD}
          </div>
        </fieldset>

        <section class="setup__group" aria-labelledby="setup-subjects">
          <div class="setup__group-head">
            <h2 class="setup__label" id="setup-subjects">Subjects</h2>
            <a href="/subjects" data-navigo class="setup__link">Edit subjects</a>
          </div>
          <p class="setup__hint" data-rule></p>
          <ul class="setup__grid" data-subjects></ul>
        </section>

        <section class="setup__group" data-options hidden aria-labelledby="setup-options">
          <h2 class="setup__label" id="setup-options">Practice options</h2>
          <div class="setup__options">
            <label class="setup__field">
              <span>Questions per subject</span>
              <select class="setup__select" name="questionsPerSubject">
                ${options(QUESTION_CHOICES, questionsPerSubject, (n) => `${n} questions`)}
              </select>
            </label>
            <label class="setup__field">
              <span>Time limit</span>
              <select class="setup__select" name="durationMinutes">
                ${options(DURATION_CHOICES, durationMinutes, formatDuration)}
              </select>
            </label>
          </div>
        </section>

        <div class="setup__bar">
          <div class="setup__status">
            <p class="setup__summary" data-summary></p>
            <p class="setup__error" data-message aria-live="polite"></p>
          </div>
          <button type="submit" class="btn btn--primary" data-start disabled>Start exam</button>
        </div>
      </form>`;
	};

	/**
	 * Shows one exam's subjects. Called when the page loads and on every exam change.
	 * @param {{ value: string, rule: string, isFree: boolean,
	 *   items: Array<{ id: string, name: string, compulsory: boolean, checked: boolean }> }} data
	 */
	const showExam = ({ value, rule, isFree, items }) => {
		find('form').elements.exam.value = value; // ticks the right exam card
		find('[data-rule]').textContent = rule;
		find('[data-options]').hidden = !isFree;

		find('[data-subjects]').innerHTML = items.length
			? items.map(subjectCard).join('')
			: '<li class="setup__hint">None of your saved subjects are offered for this exam.</li>';
	};

	/**
	 * Refreshes the bottom bar without touching the cards.
	 * @param {{ summary: string, message: string, ok: boolean }} status
	 */
	const update = ({ summary, message, ok }) => {
		canStart = ok;
		find('[data-summary]').textContent = summary;
		find('[data-message]').textContent = message;
		find('[data-start]').disabled = starting || !ok;
	};

	/** @param {boolean} on */
	const setStarting = (on) => {
		starting = on;
		const button = find('[data-start]');
		if (!button) return;

		button.textContent = on ? 'Starting…' : 'Start exam';
		button.disabled = on || !canStart;
	};

	/** @param {string} message */
	const renderError = (message) => {
		body.innerHTML = `
      <div class="setup__state" role="alert">
        <i class="bi bi-exclamation-circle" aria-hidden="true"></i>
        <p>${escapeHtml(message)}</p>
        <button type="button" class="btn btn--primary" data-retry>Try again</button>
      </div>`;
	};

	const renderEmpty = () => {
		body.innerHTML = `
      <div class="setup__state">
        <i class="bi bi-journal-plus" aria-hidden="true"></i>
        <p>You haven't picked your subjects yet.</p>
        <a href="/subjects" data-navigo class="btn btn--primary">Pick subjects</a>
      </div>`;
	};

	/**
	 * @param {{ status: 'loading' } | { status: 'error', message: string } | { status: 'empty' }
	 *   | ({ status: 'ready' } & Parameters<typeof renderShell>[0])} state
	 */
	const setState = (state) => {
		body.setAttribute('aria-busy', String(state.status === 'loading'));

		if (state.status === 'loading') body.innerHTML = SKELETON;
		else if (state.status === 'error') renderError(state.message);
		else if (state.status === 'empty') renderEmpty();
		else renderShell(state);
	};

	return { el, setState, showExam, update, setStarting };
}
