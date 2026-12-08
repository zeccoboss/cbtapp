/**
 * @file Exam view: top bar, subject tabs, question, palette, bottom bar, submit dialog.
 * Location: src/pages/exam/exam.view.js
 *
 * States: empty (no exam in progress) and ready.
 * "ready" draws the shell once; after that the page updates parts:
 *   showQuestion()  on navigation (redraws the question and options)
 *   showStatus()    on answer / flag (tabs, palette, flag button only),
 *                   so the radio the student just picked keeps focus.
 *
 * Knows about the DOM, nothing about Supabase or the store.
 */
import { escapeHtml } from "@src/utils/dom/escape-html.js";
import { contentToHtml } from "@src/utils/dom/render-math.js";
import { formatClock, examTotals, paletteLabel } from "./exam.helpers.js";

/** @typedef {import('@src/services/api/exam.service.js').ExamQuestion} ExamQuestion */

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** @param {import('@src/services/api/exam.service.js').ExamOption} option @param {boolean} checked */
const optionRow = (option, checked) => `
  <label class="exam__option">
    <input class="exam__input" type="radio" name="answer"
      value="${escapeHtml(option.id)}" ${checked ? "checked" : ""} />
    <span class="exam__letter" aria-hidden="true">${escapeHtml(option.label)}</span>
    <span class="exam__option-text">
      <span class="exam__sr">Option ${escapeHtml(option.label)}: </span>${contentToHtml(option.content, option.contentFormat)}
      ${
				option.imageUrl
					? `<img class="exam__image" src="${escapeHtml(option.imageUrl)}" alt="" loading="lazy" />`
					: ""
			}
    </span>
  </label>`;

export function ExamView() {
	const el = document.createElement("div");
	el.className = "exam";

	const find = (selector) => el.querySelector(selector);

	/** @param {{ title: string }} data */
	const renderShell = ({ title }) => {
		el.innerHTML = `
      <header class="exam__top">
        <p class="exam__title">${escapeHtml(title)}</p>
        <p class="exam__timer" role="timer" aria-label="Time left" data-timer>
          <i class="bi bi-clock" aria-hidden="true"></i>
          <span data-time>--:--</span>
        </p>
        <button type="button" class="exam__icon-btn" data-calc-toggle
          aria-label="Calculator" aria-haspopup="dialog">
          <i class="bi bi-calculator" aria-hidden="true"></i>
        </button>
        <button type="button" class="btn btn--primary" data-submit>Submit</button>
      </header>

      <nav class="exam__tabs" aria-label="Subjects" data-tabs></nav>

      <div class="exam__main">
        <article class="exam__question" data-question></article>

        <aside class="exam__side" aria-labelledby="exam-palette-title">
          <h2 class="exam__label" id="exam-palette-title">Questions</h2>
          <div class="exam__palette" data-palette></div>
          <ul class="exam__key" aria-hidden="true">
            <li><span class="exam__swatch exam__swatch--answered"></span>Answered</li>
            <li><span class="exam__swatch exam__swatch--flagged"></span>Flagged</li>
            <li><span class="exam__swatch"></span>Not answered</li>
          </ul>
          <p class="exam__shortcuts">Keys: A–E answer · N next · P previous · F flag</p>
        </aside>
      </div>

      <footer class="exam__nav">
        <button type="button" class="exam__nav-btn" data-prev>
          <i class="bi bi-chevron-left" aria-hidden="true"></i><span>Previous</span>
        </button>
        <button type="button" class="exam__nav-btn" data-flag aria-pressed="false">
          <i class="bi bi-flag" aria-hidden="true"></i><span>Flag</span>
        </button>
        <button type="button" class="exam__nav-btn" data-next>
          <span>Next</span><i class="bi bi-chevron-right" aria-hidden="true"></i>
        </button>
      </footer>

      <dialog class="exam__dialog" aria-labelledby="exam-dialog-title" data-dialog>
        <h2 id="exam-dialog-title">Submit your exam?</h2>
        <div data-dialog-body></div>
        <div class="exam__dialog-actions">
          <button type="button" class="exam__nav-btn" data-cancel-submit>Keep going</button>
          <button type="button" class="btn btn--primary" data-confirm-submit>Submit exam</button>
        </div>
      </dialog>`;
	};

	const renderEmpty = () => {
		el.innerHTML = `
      <div class="exam__state">
        <i class="bi bi-journal-x" aria-hidden="true"></i>
        <p>There's no exam in progress.</p>
        <a href="/setup" data-navigo class="btn btn--primary">Set up an exam</a>
      </div>`;
	};

	/** @param {{ status: 'empty' } | { status: 'ready', title: string }} state */
	const setState = (state) => {
		if (state.status === "empty") renderEmpty();
		else renderShell(state);
	};

	/**
	 * Draws the current question. Called on every navigation.
	 * Body and options go through the maths renderer when their format is 'latex'.
	 * @param {{ question: ExamQuestion, index: number, total: number,
	 *   subjectName: string, isFirst: boolean, isLast: boolean }} data
	 */
	const showQuestion = ({
		question,
		index,
		total,
		subjectName,
		isFirst,
		isLast,
	}) => {
		find("[data-question]").innerHTML = `
      <p class="exam__meta">
        ${escapeHtml(subjectName)} · Question ${index + 1} of ${total} · ${plural(question.marks, "mark")}
      </p>
      <div class="exam__body">${contentToHtml(question.body, question.bodyFormat)}</div>
      ${
				question.imageUrl
					? `<img class="exam__image" src="${escapeHtml(question.imageUrl)}"
              alt="Diagram for question ${index + 1}" loading="lazy" />`
					: ""
			}
      <fieldset class="exam__options">
        <legend class="exam__sr">Choose an answer</legend>
        ${question.options.map((o) => optionRow(o, o.id === question.selectedOptionId)).join("")}
      </fieldset>
      <button type="button" class="exam__clear" data-clear ${question.selectedOptionId ? "" : "hidden"}>
        Clear answer
      </button>`;

		find("[data-prev]").disabled = isFirst;
		find("[data-next]").disabled = isLast;
	};

	/**
	 * Tabs, palette and flag button. Called after every answer, flag or navigation.
	 * @param {{ progress: Array<{ subjectName: string, answered: number, total: number }>,
	 *   subjectIndex: number, questions: ExamQuestion[], questionIndex: number }} data
	 */
	const showStatus = ({ progress, subjectIndex, questions, questionIndex }) => {
		find("[data-tabs]").innerHTML = progress
			.map(
				(subject, i) => `
          <button type="button" class="exam__tab" data-subject-index="${i}"
            ${i === subjectIndex ? 'aria-current="true"' : ""}>
            <span>${escapeHtml(subject.subjectName)}</span>
            <span class="exam__tab-count">${subject.answered}/${subject.total}</span>
          </button>`,
			)
			.join("");

		find("[data-palette]").innerHTML = questions
			.map((q, i) => {
				const classes = [
					"exam__cell",
					q.selectedOptionId && "is-answered",
					q.isFlagged && "is-flagged",
					i === questionIndex && "is-current",
				]
					.filter(Boolean)
					.join(" ");

				return `<button type="button" class="${classes}" data-question-index="${i}"
          aria-label="${paletteLabel(i + 1, q)}"
          ${i === questionIndex ? 'aria-current="true"' : ""}>${i + 1}</button>`;
			})
			.join("");

		const current = questions[questionIndex];
		const flag = find("[data-flag]");
		flag.setAttribute("aria-pressed", String(current.isFlagged));
		flag.querySelector("i").className =
			`bi ${current.isFlagged ? "bi-flag-fill" : "bi-flag"}`;
		flag.querySelector("span").textContent = current.isFlagged
			? "Flagged"
			: "Flag";
	};

	/**
	 * Syncs the radios and the Clear button with the saved answer
	 * (used after clearing, or answering with the keyboard).
	 * @param {string|null} optionId
	 */
	const setAnswer = (optionId) => {
		for (const input of el.querySelectorAll('input[name="answer"]')) {
			input.checked = input.value === optionId;
		}
		const clear = find("[data-clear]");
		if (clear) clear.hidden = !optionId;
	};

	/** @param {number} ms @param {boolean} low */
	const setTimer = (ms, low) => {
		const timer = find("[data-timer]");
		if (!timer) return;
		find("[data-time]").textContent = formatClock(ms);
		timer.classList.toggle("is-low", low);
	};

	/** @param {Array<{ subjectName: string, answered: number, flagged: number, total: number }>} progress */
	const openConfirm = (progress) => {
		const totals = examTotals(progress);

		find("[data-dialog-body]").innerHTML = `
      <ul class="exam__summary">
        ${progress
					.map(
						(s) => `
          <li>
            <span>${escapeHtml(s.subjectName)}</span>
            <span>${s.answered}/${s.total}${s.flagged ? ` · ${s.flagged} flagged` : ""}</span>
          </li>`,
					)
					.join("")}
      </ul>
      <p class="exam__warning">
        ${
					totals.unanswered
						? `You have <strong>${plural(totals.unanswered, "unanswered question")}</strong>. `
						: "Every question is answered. "
				}You can't change your answers after submitting.
      </p>`;

		find("[data-dialog]").showModal();
	};

	const closeConfirm = () => find("[data-dialog]")?.close();

	/** @param {boolean} on */
	const setSubmitting = (on) => {
		for (const button of el.querySelectorAll(
			"[data-submit], [data-confirm-submit]",
		)) {
			button.disabled = on;
		}
		const confirm = find("[data-confirm-submit]");
		if (confirm) confirm.textContent = on ? "Submitting…" : "Submit exam";
	};

	return {
		el,
		setState,
		showQuestion,
		showStatus,
		setAnswer,
		setTimer,
		openConfirm,
		closeConfirm,
		setSubmitting,
	};
}
