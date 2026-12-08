/**
 * @file Results page: score summary, then a review of every answer.
 * Location: src/pages/results/results.page.js
 *
 * Route: /results/:sessionId. Everything comes from the database
 * (getReview), not the store, so results survive a refresh and can be
 * opened later from history.
 */
import "./results.styles.css";
import { getReview } from "@src/services/api/exam.service.js";
import { loadMath } from "@src/utils/dom/render-math.js";
import { ResultsView } from "./results.view.js";
import { resultsEvents } from "./results.events.js";
import {
	buildSummary,
	filterQuestions,
	reviewCounts,
} from "./results.helpers.js";

/**
 * @param {Object} ctx - From mount.js.
 * @param {{ sessionId?: string }} ctx.params
 * @param {(fn: Function) => void} ctx.onDestroy
 * @returns {Promise<HTMLElement>}
 */
export default async function ResultsPage({ params, onDestroy }) {
	const view = ResultsView();
	const { sessionId } = params;

	let destroyed = false;

	const state = {
		/** @type {import('@src/services/api/exam.service.js').ExamSession|null} */
		session: null,
		subjectIndex: 0,
		/** @type {import('./results.helpers.js').ReviewFilter} */
		filter: "all",
	};

	const paintReview = () => {
		const attempts = state.session.subjectAttempts;
		const questions = attempts[state.subjectIndex].questions;

		view.showReview({
			subjectNames: attempts.map((a) => a.subject.name),
			subjectIndex: state.subjectIndex,
			filter: state.filter,
			counts: reviewCounts(questions),
			questions: filterQuestions(questions, state.filter),
		});
	};

	const load = async () => {
		view.setState({ status: "loading" });

		// Fetch the review and KaTeX at the same time. loadMath never throws:
		// if it fails, formulas just show as plain "$...$" text.
		const [{ data, error }] = await Promise.all([
			getReview(sessionId),
			loadMath(),
		]);
		if (destroyed) return;

		if (error) {
			view.setState({ status: "error", message: error });
			return;
		}

		state.session = data;
		view.setState({ status: "ready", summary: buildSummary(data) });
		paintReview();
	};

	const handlers = {
		onSubject: (index) => {
			state.subjectIndex = index;
			state.filter = "all"; // a fresh subject starts unfiltered
			paintReview();
		},

		onFilter: (filter) => {
			state.filter = filter;
			paintReview();
		},

		onRetry: load,
	};

	onDestroy(resultsEvents(view.el, handlers));
	onDestroy(() => {
		destroyed = true;
	});

	load(); // not awaited: the skeleton shows straight away while data loads

	return view.el;
}
