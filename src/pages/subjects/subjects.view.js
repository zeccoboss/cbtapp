/**
 * @file Subjects view: every state of the page (loading, error, ready).
 * Location: src/pages/subjects/subjects.view.js
 *
 * Knows about the DOM, nothing about Supabase or the store.
 * Buttons come from the shared src/styles/ buttons (btn, btn--primary).
 */
import { escapeHtml } from '@src/utils/dom/escape-html.js';
import { splitSubjects, countLabel } from './subjects.helpers.js';

/** @typedef {import('@src/services/api/catalog.service.js').Subject} Subject */
/** @typedef {import('@src/services/api/catalog.service.js').Stream} Stream */

/**
 * @typedef {Object} ReadyData
 * @property {Stream[]} streams
 * @property {Subject[]} subjects
 * @property {string|null} streamCode
 * @property {string[]} recommendedIds
 * @property {Set<string>} selected
 */

// ── Small templates ─────────────────────────────────────────────────────────

/** @param {Stream} stream @param {boolean} checked */
const streamPill = (stream, checked) => `
  <label class="subjects__pill">
    <input class="subjects__input" type="radio" name="stream"
      value="${escapeHtml(stream.code)}" ${checked ? 'checked' : ''} />
    <span>${escapeHtml(stream.name)}</span>
  </label>`;

/** @param {Subject} subject @param {boolean} checked */
const subjectCard = (subject, checked) => `
  <li>
    <label class="subjects__card">
      <input class="subjects__input" type="checkbox" name="subject"
        value="${escapeHtml(subject.id)}" ${checked ? 'checked' : ''} />
      <i class="bi bi-circle" aria-hidden="true"></i>
      <i class="bi bi-check-circle-fill" aria-hidden="true"></i>
      <span class="subjects__card-name">${escapeHtml(subject.name)}</span>
    </label>
  </li>`;

/** @param {Subject[]} subjects @param {Set<string>} selected */
const subjectGrid = (subjects, selected) => `
  <ul class="subjects__grid">
    ${subjects.map((subject) => subjectCard(subject, selected.has(subject.id))).join('')}
  </ul>`;

const SKELETON = `
  <div class="subjects__skeleton" aria-hidden="true">
    <div class="subjects__bone subjects__bone--label"></div>
    <div class="subjects__streams">
      ${'<div class="subjects__bone subjects__bone--pill"></div>'.repeat(3)}
    </div>
    <div class="subjects__bone subjects__bone--label"></div>
    <div class="subjects__grid">
      ${'<div class="subjects__bone subjects__bone--card"></div>'.repeat(8)}
    </div>
  </div>
  <p class="subjects__sr" role="status">Loading your subjects…</p>`;

// ── View ────────────────────────────────────────────────────────────────────

export function SubjectsView() {
	const el = document.createElement('section');
	el.className = 'subjects';

	el.innerHTML = `
    <header class="subjects__header">
      <h1>Your subjects</h1>
      <p>Pick what you're studying. We'll remember it for next time.</p>
    </header>
    <div class="subjects__body" data-body></div>
  `;

	const body = el.querySelector('[data-body]');
	let saving = false;

	/** @param {string} message */
	const renderError = (message) => {
		body.innerHTML = `
      <div class="subjects__state" role="alert">
        <i class="bi bi-exclamation-circle" aria-hidden="true"></i>
        <p>${escapeHtml(message)}</p>
        <button type="button" class="btn btn--primary" data-retry>Try again</button>
      </div>`;
	};

	/** @param {ReadyData} data */
	const renderReady = ({ streams, subjects, streamCode, recommendedIds, selected }) => {
		const { recommended, more } = splitSubjects(subjects, recommendedIds);
		const stream = streams.find((s) => s.code === streamCode);

		const recommendedTitle = stream ? `Recommended for ${stream.name}` : 'Recommended';
		const recommendedHint = stream
			? 'No suggestions for this stream yet.'
			: 'Pick a stream to see suggested subjects.';
		// With no suggestions, the second list holds every subject.
		const moreTitle = recommended.length ? 'More subjects' : 'All subjects';

		body.innerHTML = `
      <form class="subjects__form" novalidate>
        <fieldset class="subjects__group">
          <legend class="subjects__label">Stream</legend>
          <div class="subjects__streams">
            ${streams.map((s) => streamPill(s, s.code === streamCode)).join('')}
          </div>
        </fieldset>

        <section class="subjects__group" aria-labelledby="subjects-recommended">
          <div class="subjects__group-head">
            <h2 class="subjects__label" id="subjects-recommended">${escapeHtml(recommendedTitle)}</h2>
            ${
							recommended.length
								? '<button type="button" class="subjects__link-btn" data-use-recommended>Use recommended</button>'
								: ''
						}
          </div>
          ${
						recommended.length
							? subjectGrid(recommended, selected)
							: `<p class="subjects__hint">${recommendedHint}</p>`
					}
        </section>

        ${
					more.length
						? `<section class="subjects__group" aria-labelledby="subjects-more">
                <h2 class="subjects__label" id="subjects-more">${moreTitle}</h2>
                ${subjectGrid(more, selected)}
              </section>`
						: ''
				}

        <div class="subjects__bar">
          <p class="subjects__count" data-count aria-live="polite"></p>
          <button type="submit" class="btn btn--primary" data-continue>Continue</button>
        </div>
      </form>`;

		setSelection(selected);
	};

	/**
	 * Updates ticks, the count and the Continue button without re-rendering,
	 * so focus stays on the card the student just tapped.
	 * @param {Set<string>} selected
	 */
	const setSelection = (selected) => {
		for (const input of body.querySelectorAll('input[name="subject"]')) {
			input.checked = selected.has(input.value);
		}

		const count = body.querySelector('[data-count]');
		const button = body.querySelector('[data-continue]');
		if (count) count.textContent = countLabel(selected.size);
		if (button) button.disabled = saving || selected.size === 0;
	};

	/** @param {boolean} on */
	const setSaving = (on) => {
		saving = on;
		const button = body.querySelector('[data-continue]');
		if (!button) return;

		button.textContent = on ? 'Saving…' : 'Continue';
		// Re-enable only if something is still selected.
		button.disabled = on || body.querySelectorAll('input[name="subject"]:checked').length === 0;
	};

	/**
	 * @param {{ status: 'loading' } | { status: 'error', message: string } | ({ status: 'ready' } & ReadyData)} state
	 */
	const setState = (state) => {
		body.setAttribute('aria-busy', String(state.status === 'loading'));

		if (state.status === 'loading') body.innerHTML = SKELETON;
		else if (state.status === 'error') renderError(state.message);
		else renderReady(state);
	};

	return { el, setState, setSelection, setSaving };
}
