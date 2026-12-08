/**
 * @file Results view: score summary, per-subject scores, answer review.
 * Location: src/pages/results/results.view.js
 *
 * States: loading, error, ready.
 * "ready" draws the summary and the review shell once; switching subject
 * or filter only redraws the review (showReview).
 *
 * Knows about the DOM, nothing about Supabase or the store.
 */
import { escapeHtml } from "@src/utils/dom/escape-html.js";
import { contentToHtml, mathToHtml } from "@src/utils/dom/render-math.js";
import { verdict } from "./results.helpers.js";

/** @typedef {import('@src/services/api/exam.service.js').ExamQuestion} ExamQuestion */
/** @typedef {ReturnType<typeof import('./results.helpers.js').buildSummary>} Summary */

const VERDICTS = {
	correct: { icon: "bi-check-circle-fill", text: "Correct" },
	wrong: { icon: "bi-x-circle-fill", text: "Wrong" },
	skipped: { icon: "bi-dash-circle", text: "Not answered" },
};

const FILTERS = [
	{ value: "all", label: "All" },
	{ value: "wrong", label: "Wrong" },
	{ value: "skipped", label: "Not answered" },
];

// ── Small templates ─────────────────────────────────────────────────────────

/** @param {Summary['subjects'][number]} subject */
const subjectRow = (subject) => `
  <li class="results__subject">
    <div class="results__subject-head">
      <span class="results__subject-name">${escapeHtml(subject.name)}</span>
      <span class="results__subject-score">${subject.score}/${subject.maxScore} · ${subject.percent}%</span>
    </div>
    <div class="results__bar" aria-hidden="true">
      <span class="results__bar-fill" style="width: ${subject.percent}%"></span>
    </div>
    <p class="results__subject-meta">${subject.correct} of ${subject.total} correct</p>
  </li>`;

/** @param {ExamQuestion} question */
const optionRow = (question) => (option) => {
	const isAnswer = option.id === question.correctOptionId;
	const isPick = option.id === question.selectedOptionId;
	const classes = [
		"results__option",
		isAnswer && "is-answer",
		isPick && !isAnswer && "is-wrong-pick",
	]
		.filter(Boolean)
		.join(" ");

	const tag = isAnswer
		? `<span class="results__tag results__tag--answer">${isPick ? "Your answer · Correct" : "Correct answer"}</span>`
		: isPick
			? '<span class="results__tag results__tag--wrong">Your answer</span>'
			: "";

	return `
    <li class="${classes}">
      <span class="results__letter" aria-hidden="true">${escapeHtml(option.label)}</span>
      <span class="results__option-text">
        <span class="results__sr">Option ${escapeHtml(option.label)}: </span>${contentToHtml(option.content, option.contentFormat)}
        ${
					option.imageUrl
						? `<img class="results__image" src="${escapeHtml(option.imageUrl)}" alt="" loading="lazy" />`
						: ""
				}
      </span>
      ${tag}
    </li>`;
};

/** @param {ExamQuestion} question */
const reviewCard = (question) => {
	const result = verdict(question);
	const { icon, text } = VERDICTS[result];

	return `
    <article class="results__item is-${result}">
      <header class="results__item-head">
        <span class="results__number">Question ${question.number}</span>
        <span class="results__verdict">
          <i class="bi ${icon}" aria-hidden="true"></i>${text}
        </span>
      </header>
      <div class="results__body">${contentToHtml(question.body, question.bodyFormat)}</div>
      ${
				question.imageUrl
					? `<img class="results__image" src="${escapeHtml(question.imageUrl)}"
              alt="Diagram for question ${question.number}" loading="lazy" />`
					: ""
			}
      <ul class="results__options">
        ${question.options.map(optionRow(question)).join("")}
      </ul>
      ${
				question.explanation
					? `<div class="results__explanation">
              <p class="results__explanation-title">Explanation</p>
              <p>${mathToHtml(question.explanation)}</p>
            </div>`
					: ""
			}
    </article>`;
};

const SKELETON = `
  <div class="results__skeleton" aria-hidden="true">
    <div class="results__bone results__bone--hero"></div>
    ${'<div class="results__bone results__bone--row"></div>'.repeat(3)}
  </div>
  <p class="results__sr" role="status">Loading your results…</p>`;

// ── View ────────────────────────────────────────────────────────────────────

export function ResultsView() {
	const el = document.createElement("section");
	el.className = "results";

	const find = (selector) => el.querySelector(selector);

	/** @param {Summary} summary */
	const renderReady = (summary) => {
		const headline = summary.jamb
			? `<p class="results__score">${summary.jamb.score}<span>/${summary.jamb.max}</span></p>
         <p class="results__score-note">Estimated JAMB score · ${summary.percent}% overall</p>`
			: `<p class="results__score">${summary.percent}<span>%</span></p>
         <p class="results__score-note">${summary.score} of ${summary.maxScore} marks</p>`;

		el.innerHTML = `
      <header class="results__header">
        <h1>Your results</h1>
        <p>${escapeHtml(summary.title)}${summary.date ? ` · ${escapeHtml(summary.date)}` : ""}</p>
      </header>

      <div class="results__overview">
        <div class="results__hero">
          ${headline}
          <p class="results__score-note">${summary.correct} of ${summary.total} questions correct</p>
        </div>
        <ul class="results__subjects">
          ${summary.subjects.map(subjectRow).join("")}
        </ul>
      </div>

      <div class="results__actions">
        <a href="/setup" data-navigo class="btn btn--primary">Practice again</a>
        <a href="/subjects" data-navigo class="results__link">Change subjects</a>
      </div>

      <section class="results__review" aria-labelledby="results-review-title">
        <h2 id="results-review-title">Review answers</h2>
        <nav class="results__tabs" aria-label="Subjects" data-tabs></nav>
        <div class="results__filters" role="group" aria-label="Show" data-filters></div>
        <div class="results__list" data-review></div>
      </section>`;
	};

	/** @param {string} message */
	const renderError = (message) => {
		el.innerHTML = `
      <div class="results__state" role="alert">
        <i class="bi bi-exclamation-circle" aria-hidden="true"></i>
        <p>${escapeHtml(message)}</p>
        <div class="results__actions">
          <button type="button" class="btn btn--primary" data-retry>Try again</button>
          <a href="/setup" data-navigo class="results__link">Back to practice</a>
        </div>
      </div>`;
	};

	/**
	 * @param {{ status: 'loading' } | { status: 'error', message: string }
	 *   | { status: 'ready', summary: Summary }} state
	 */
	const setState = (state) => {
		el.setAttribute("aria-busy", String(state.status === "loading"));

		if (state.status === "loading") el.innerHTML = SKELETON;
		else if (state.status === "error") renderError(state.message);
		else renderReady(state.summary);
	};

	/**
	 * Redraws the review: subject tabs, filter buttons, question cards.
	 * @param {{ subjectNames: string[], subjectIndex: number,
	 *   filter: string, counts: Record<string, number>, questions: ExamQuestion[] }} data
	 */
	const showReview = ({
		subjectNames,
		subjectIndex,
		filter,
		counts,
		questions,
	}) => {
		find("[data-tabs]").innerHTML = subjectNames
			.map(
				(name, i) => `
          <button type="button" class="results__tab" data-subject-index="${i}"
            ${i === subjectIndex ? 'aria-current="true"' : ""}>${escapeHtml(name)}</button>`,
			)
			.join("");

		find("[data-filters]").innerHTML = FILTERS.map(
			({ value, label }) => `
        <button type="button" class="results__filter" data-filter="${value}"
          aria-pressed="${value === filter}">${label} (${counts[value]})</button>`,
		).join("");

		const emptyText =
			filter === "wrong"
				? "No wrong answers in this subject."
				: "Nothing to show here.";

		find("[data-review]").innerHTML = questions.length
			? questions.map(reviewCard).join("")
			: `<p class="results__empty">${emptyText}</p>`;
	};

	return { el, setState, showReview };
}
