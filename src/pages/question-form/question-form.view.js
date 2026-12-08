/**
 * @file Question form: the screen and its states (can't-load, ready, saving).
 * Location: src/pages/question-form/question-form.view.js
 *
 * Fields are built once, so typing never loses focus. setState only touches
 * the error messages and the Save button; refreshPreviews redraws the KaTeX boxes.
 */
import { escapeHtml } from '@src/utils/dom/escape-html.js';
import { contentToHtml } from '@src/utils/dom/render-math.js';
import { DIFFICULTIES, OPTION_LABELS, controlNameFor } from './question-form.helpers.js';

/**
 * @param {Object} config
 * @param {Array<{ id: string, name: string }>|null} config.subjects
 * @param {import('./question-form.helpers.js').FormValues} config.values   starting values
 * @param {boolean} config.isEdit
 * @param {number} config.timesUsed   > 0 locks subject and correct answer
 * @param {string|null} config.loadError   set when the question or subjects couldn't load
 * @returns {{
 *   el: HTMLElement,
 *   form: HTMLFormElement|null,
 *   setState: (patch: { status?: 'idle'|'saving', fieldErrors?: Record<string,string>, formError?: string|null }) => void,
 *   refreshPreviews: () => void,
 * }}
 */
export function QuestionFormView({ subjects, values, isEdit, timesUsed, loadError }) {
	const el = document.createElement('section');
	el.className = 'qf';

	const header = `
    <header class="qf__header">
      <a href="/admin/questions" data-navigo class="qf__back">
        <i class="bi bi-arrow-left" aria-hidden="true"></i><span>Questions</span>
      </a>
      <h1>${isEdit ? 'Edit question' : 'New question'}</h1>
    </header>`;

	// Couldn't load what the form needs: say so, offer the way back.
	if (loadError) {
		el.innerHTML = `${header}<p class="qf__notice qf__notice--error" role="alert">${escapeHtml(loadError)}</p>`;
		return { el, form: null, setState() {}, refreshPreviews() {} };
	}

	const locked = timesUsed > 0;

	/** Label + control + (optional) hint + a slot for the error message. */
	const field = (name, label, control, hint = '') => `
    <div class="qf__field">
      <label class="qf__label" for="qf-${name}">${label}</label>
      ${control}
      ${hint ? `<p class="qf__hint">${hint}</p>` : ''}
      <p class="qf__error" data-error-for="${name}" role="alert" hidden></p>
    </div>`;

	const preview = (name) => `<div class="qf__preview" data-preview="${name}" hidden></div>`;

	const subjectOptions = subjects
		.map(
			(s) =>
				`<option value="${escapeHtml(s.id)}" ${s.id === values.subjectId ? 'selected' : ''}>${escapeHtml(s.name)}</option>`,
		)
		.join('');

	const difficultyOptions = DIFFICULTIES.map(
		(d) => `<option value="${d.value}" ${d.value === values.difficulty ? 'selected' : ''}>${d.label}</option>`,
	).join('');

	const optionRows = OPTION_LABELS.map((label) => {
		const name = `option-${label}`;
		const optional = label === 'E' ? ' (optional)' : '';
		return `
      <div class="qf__option">
        <label class="qf__correct" title="Mark ${label} as the correct answer">
          <input type="radio" name="correct" value="${label}" ${values.correctLabel === label ? 'checked' : ''} ${locked ? 'disabled' : ''} />
          <span>${label}</span>
        </label>
        <div class="qf__option-body">
          <input type="text" id="qf-${name}" name="${name}" value="${escapeHtml(values.options[label])}"
                 placeholder="Option ${label}${optional}" aria-label="Option ${label} text" autocomplete="off" />
          ${preview(name)}
        </div>
      </div>`;
	}).join('');

	el.innerHTML = `
    ${header}
    ${
			locked
				? `<p class="qf__notice" role="note">
             <i class="bi bi-lock" aria-hidden="true"></i>
             <span>This question has been used in ${timesUsed} ${timesUsed === 1 ? 'exam' : 'exams'}.
             You can fix wording, but the subject, the correct answer and removing options are locked,
             so old results stay accurate. To change those, retire it and create a new question.</span>
           </p>`
				: ''
		}

    <form class="qf__form" data-form novalidate>
      <div class="qf__grid">
        ${field('subjectId', 'Subject', `<select id="qf-subjectId" name="subjectId" ${locked ? 'disabled' : ''}><option value="">Choose a subject</option>${subjectOptions}</select>`)}
        ${field('topic', 'Topic', `<input type="text" id="qf-topic" name="topic" value="${escapeHtml(values.topic)}" placeholder="e.g. Logarithms" autocomplete="off" />`)}
        ${field('difficulty', 'Difficulty', `<select id="qf-difficulty" name="difficulty">${difficultyOptions}</select>`)}
        ${field('marks', 'Marks', `<input type="number" id="qf-marks" name="marks" value="${Number(values.marks) || 1}" min="1" step="1" inputmode="numeric" />`)}
      </div>

      <label class="qf__switch">
        <input type="checkbox" name="bodyFormat" ${values.bodyFormat === 'latex' ? 'checked' : ''} />
        <span>This question uses formulas. Write them between dollar signs, like <code>$x^2 + 1$</code>.</span>
      </label>

      ${field('body', 'Question', `<textarea id="qf-body" name="body" rows="4">${escapeHtml(values.body)}</textarea>${preview('body')}`)}

      <fieldset class="qf__options">
        <legend class="qf__label">Options <span class="qf__hint-inline">Tick the correct one. A to D are the usual four; E is optional.</span></legend>
        ${optionRows}
        <p class="qf__error" data-error-for="options" role="alert" hidden></p>
        <p class="qf__error" data-error-for="correct" role="alert" hidden></p>
      </fieldset>

      ${field('explanation', 'Explanation', `<textarea id="qf-explanation" name="explanation" rows="4">${escapeHtml(values.explanation)}</textarea>${preview('explanation')}`, 'Students read this after they submit an exam.')}

      <p class="qf__error qf__error--form" data-form-error role="alert" hidden></p>

      <div class="qf__actions">
        <button type="submit" class="qf__btn qf__btn--primary" data-submit>${isEdit ? 'Save changes' : 'Create question'}</button>
        <a href="/admin/questions" data-navigo class="qf__btn">Cancel</a>
      </div>
    </form>
  `;

	const form = el.querySelector('[data-form]');
	const submit = el.querySelector('[data-submit]');
	const formError = el.querySelector('[data-form-error]');
	const idleLabel = submit.textContent;

	/** @param {{ status?: 'idle'|'saving', fieldErrors?: Record<string,string>, formError?: string|null }} patch */
	function setState({ status, fieldErrors, formError: message }) {
		if (status) {
			submit.disabled = status === 'saving';
			submit.textContent = status === 'saving' ? 'Saving…' : idleLabel;
		}

		if (fieldErrors) {
			for (const slot of el.querySelectorAll('[data-error-for]')) {
				const text = fieldErrors[slot.dataset.errorFor];
				slot.textContent = text ?? '';
				slot.hidden = !text;
			}

			// Put the cursor on the first field that needs attention.
			const firstKey = Object.keys(fieldErrors)[0];
			if (firstKey) {
				const name = controlNameFor(firstKey);
				(form.querySelector(`[name="${name}"]`) ?? form.elements[name])?.focus();
			}
		}

		if (message !== undefined) {
			formError.textContent = message ?? '';
			formError.hidden = !message;
		}
	}

	/** Redraws every KaTeX preview. Only shown when formulas are on AND the text has a "$". */
	function refreshPreviews() {
		const useFormulas = form.elements.bodyFormat.checked;

		for (const box of el.querySelectorAll('[data-preview]')) {
			const text = form.elements[box.dataset.preview].value;
			const show = useFormulas && text.includes('$');
			box.hidden = !show;
			if (show) box.innerHTML = contentToHtml(text, 'latex');
		}
	}

	return { el, form, setState, refreshPreviews };
}
