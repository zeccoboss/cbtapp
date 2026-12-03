/**
 * @file Exam setup page: pick an exam, pick its subjects, start.
 * Location: src/pages/setup/setup.page.js
 *
 * The rules shown here (min/max subjects, compulsory ones) only guide the
 * student. start_exam_session() checks them again on the server, and its
 * messages come back as toasts if anything slips through.
 */
import "./setup.styles.css";
import { router } from "@src/router/router.js";
import { toast } from "@src/components/toast/toast.js";
import store from "@src/store/app.store.js";
import {
	getExamTypes,
	getSubjects,
} from "@src/services/api/catalog.service.js";
import { getSavedSubjects } from "@src/services/api/profile.service.js";
import { startExam, loadExam } from "@src/services/api/exam.service.js";
import { SetupView } from "./setup.view.js";
import { setupEvents } from "./setup.events.js";
import {
	FREE_PRACTICE,
	subjectsForExam,
	defaultSelection,
	checkSelection,
	ruleText,
	examSummary,
} from "./setup.helpers.js";

/** @typedef {import('@src/services/api/catalog.service.js').ExamType} ExamType */

/**
 * @param {Object} ctx - From mount.js.
 * @param {(fn: Function) => void} ctx.onDestroy
 * @returns {Promise<HTMLElement>}
 */
export default async function SetupPage({ onDestroy }) {
	const view = SetupView();
	const setup = store.setup; // a copy: earlier choices, if any

	let destroyed = false;
	let starting = false;

	const state = {
		/** @type {ExamType[]} */
		examTypes: [],
		/** @type {Map<string, { id: string, name: string }>} */
		subjectsById: new Map(),
		/** @type {string[]} the student's saved subjects, in their order */
		savedIds: [],
		/** @type {ExamType|null} null = free practice */
		examType: null,
		/** @type {Array<{ id: string, compulsory: boolean }>} subjects offered for the current exam */
		list: [],
		/** @type {Set<string>} */
		selected: new Set(),
		questionsPerSubject: setup.questionsPerSubject,
		durationMinutes: setup.durationMinutes ?? 30,
	};

	/** The ticked ids in on-screen order (becomes the exam's tab order). */
	const selectedIds = () =>
		state.list
			.filter((item) => state.selected.has(item.id))
			.map((item) => item.id);

	/** Recomputes the rule check and summary, then updates the bottom bar. */
	const refresh = () => {
		const ids = selectedIds();
		const { ok, message } = checkSelection({
			count: ids.length,
			available: state.list.length,
			examType: state.examType,
		});

		view.update({
			ok,
			message,
			summary: examSummary({
				examType: state.examType,
				subjectIds: ids,
				questionsPerSubject: state.questionsPerSubject,
				durationMinutes: state.durationMinutes,
			}),
		});
	};

	/** @param {string} value - exam code or FREE_PRACTICE */
	const selectExam = (value) => {
		state.examType = state.examTypes.find((e) => e.code === value) ?? null;
		state.list = subjectsForExam(state.examType, state.savedIds);
		state.selected = defaultSelection(state.list, state.examType);

		view.showExam({
			value: state.examType?.code ?? FREE_PRACTICE,
			rule: ruleText(state.examType),
			isFree: !state.examType,
			items: state.list.map((item) => ({
				...item,
				name: state.subjectsById.get(item.id)?.name ?? "Unknown subject",
				checked: state.selected.has(item.id),
			})),
		});
		refresh();
	};

	const load = async () => {
		view.setState({ status: "loading" });

		const results = await Promise.all([
			getExamTypes(),
			getSubjects(),
			getSavedSubjects(),
		]);
		if (destroyed) return;

		const failed = results.find((result) => result.error);
		if (failed) {
			view.setState({ status: "error", message: failed.error });
			return;
		}

		const [examTypes, subjects, saved] = results;
		state.examTypes = examTypes.data;
		state.subjectsById = new Map(subjects.data.map((s) => [s.id, s]));

		// Keep the order from the subjects page when we came straight from it;
		// after a refresh the store is empty, so use the database's list.
		const savedIds = saved.data.map((s) => s.id);
		const fromStore = setup.subjectIds.filter((id) => savedIds.includes(id));
		state.savedIds = [
			...fromStore,
			...savedIds.filter((id) => !fromStore.includes(id)),
		];

		if (state.savedIds.length === 0) {
			view.setState({ status: "empty" });
			return;
		}

		view.setState({
			status: "ready",
			examTypes: state.examTypes,
			hasActiveSession: store.hasActiveSession,
			questionsPerSubject: state.questionsPerSubject,
			durationMinutes: state.durationMinutes,
		});

		// Start on the last exam they picked, else the first available one.
		const previous = state.examTypes.find(
			(e) => e.code === setup.examType && e.isActive,
		);
		const firstActive = state.examTypes.find((e) => e.isActive);
		selectExam((previous ?? firstActive)?.code ?? FREE_PRACTICE);
	};

	const handlers = {
		onExamChange: selectExam,

		onToggle: (subjectId, checked) => {
			if (checked) state.selected.add(subjectId);
			else state.selected.delete(subjectId);
			refresh();
		},

		onOptionChange: (name, value) => {
			state[name] = value;
			refresh();
		},

		onRetry: load,

		onStart: async () => {
			if (starting) return; // double taps

			const subjectIds = selectedIds();
			const check = checkSelection({
				count: subjectIds.length,
				available: state.list.length,
				examType: state.examType,
			});
			if (!check.ok) return;

			const isFree = !state.examType;
			starting = true;
			view.setStarting(true);

			try {
				// 1. The server creates the session and picks the questions.
				const started = await startExam({
					subjectIds,
					examType: state.examType?.code ?? null,
					durationMinutes: isFree ? state.durationMinutes : null, // exams use their own time
					questionsPerSubject: state.questionsPerSubject,
				});
				if (started.error) {
					toast({ message: started.error, type: "error" });
					return;
				}

				// 2. Load everything the exam screen needs.
				const exam = await loadExam(started.data);
				if (exam.error) {
					toast({ message: exam.error, type: "error" });
					return;
				}

				// 3. Remember the choices, hand the session to the store, go.
				store.setSubjects(subjectIds);
				store.setExamType(state.examType?.code ?? null);
				store.setDuration(isFree ? state.durationMinutes : null);
				store.setQuestionsPerSubject(state.questionsPerSubject);
				store.startSession(exam.data);

				router.navigate("/exam");
			} finally {
				starting = false;
				if (!destroyed) view.setStarting(false);
			}
		},
	};

	onDestroy(setupEvents(view.el, handlers));
	onDestroy(() => {
		destroyed = true;
	});

	load(); // not awaited: the skeleton shows straight away while data loads

	return view.el;
}
