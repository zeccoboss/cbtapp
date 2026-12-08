/**
 * @file AppStore: the app's in-memory state for exam setup, the active exam and results.
 * Location: src/store/app.store.js
 *
 * What it does NOT do:
 *   - talk to Supabase (services do that)
 *   - know who is logged in (auth.service.js does that; Supabase keeps the session)
 *
 * Pattern for anything that must reach the database:
 *   const change = store.selectAnswer(questionId, optionId); // 1. update the UI instantly
 *   await saveAnswer(change);                               // 2. persist via the service
 *
 * The active exam is mirrored to localStorage on every change, so a refresh
 * or dropped connection doesn't lose progress.
 *
 * Every answer or flag is also marked "unsent" until the page confirms the
 * server has it (markSent), so a failed save can be retried later.
 */
import { bus } from "@src/core/event-bus.js";
import { EXAM } from "@src/core/event-names.js";
import {
	readFromLocalStorage,
	writeToLocalStorage,
	removeFromLocalStorage,
} from "@src/services/storage/local-storage.js";

/** @typedef {import('@src/services/api/exam.service.js').ExamSession} ExamSession */
/** @typedef {import('@src/services/api/exam.service.js').SubjectAttempt} SubjectAttempt */
/** @typedef {import('@src/services/api/exam.service.js').ExamQuestion} ExamQuestion */

/**
 * Choices made on the setup screens, in the shape startExam() takes.
 * @typedef {Object} ExamSetup
 * @property {string|null} streamCode         only drives recommendations
 * @property {string[]} subjectIds            in tab order
 * @property {string|null} examType           'jamb' | 'waec' | null (free practice)
 * @property {number|null} durationMinutes    null = the exam's default
 * @property {number} questionsPerSubject     free practice only
 */

/** Where the student is on the exam screen. */
/** @typedef {{ subjectIndex: number, questionIndex: number }} ExamPosition */

const SESSION_KEY = "exam:session";

/** @returns {ExamSetup} */
const emptySetup = () => ({
	streamCode: null,
	subjectIds: [],
	examType: null,
	durationMinutes: null,
	questionsPerSubject: 20,
});

/** @returns {ExamPosition} */
const startPosition = () => ({ subjectIndex: 0, questionIndex: 0 });

class AppStore {
	/** @type {ExamSetup} */
	#setup = emptySetup();

	/** @type {ExamSession|null} */
	#session = null;

	/** @type {ExamPosition} */
	#position = startPosition();

	/** @type {ExamSession|null} a submitted session with answer keys, from getReview() */
	#results = null;

	/**
	 * questionId → { attempt, question }, rebuilt whenever a session is loaded.
	 * Finding a question is then instant instead of searching every subject.
	 * @type {Map<string, { attempt: SubjectAttempt, question: ExamQuestion }>}
	 */
	#questionIndex = new Map();

	/** Ids of questions whose latest answer/flag the server hasn't confirmed. */
	#unsent = new Set();

	// ── Setup ──────────────────────────────────────────────────────────────

	/** A copy, so callers can't change the store without going through its methods. */
	get setup() {
		return { ...this.#setup, subjectIds: [...this.#setup.subjectIds] };
	}

	/** @param {string|null} code */
	setStream(code) {
		this.#setup.streamCode = code || null;
	}

	/** @param {string[]} ids - in the order the tabs should appear */
	setSubjects(ids) {
		if (!Array.isArray(ids)) {
			console.error("setSubjects expects an array of subject ids");
			return;
		}
		this.#setup.subjectIds = [...new Set(ids)]; // drop duplicates, keep order
	}

	/** @param {string|null} code - null = free practice */
	setExamType(code) {
		this.#setup.examType = code || null;
	}

	/** @param {number|null} minutes - null = the exam's default length */
	setDuration(minutes) {
		this.#setup.durationMinutes =
			Number.isInteger(minutes) && minutes > 0 ? minutes : null;
	}

	/** @param {number} count - free practice only */
	setQuestionsPerSubject(count) {
		if (Number.isInteger(count) && count > 0)
			this.#setup.questionsPerSubject = count;
	}

	resetSetup() {
		this.#setup = emptySetup();
	}

	// ── Active session ─────────────────────────────────────────────────────

	/** The active exam (read-only: change it through the methods below). */
	get session() {
		return this.#session;
	}

	get hasActiveSession() {
		return this.#session?.status === "in_progress";
	}

	/** @returns {ExamPosition} */
	get position() {
		return { ...this.#position };
	}

	/** The subject tab currently open. */
	get currentSubject() {
		return this.#session?.subjectAttempts[this.#position.subjectIndex] ?? null;
	}

	/** The question currently on screen. */
	get currentQuestion() {
		return this.currentSubject?.questions[this.#position.questionIndex] ?? null;
	}

	/** Milliseconds left on the clock (0 when time is up, null with no session). */
	get timeRemainingMs() {
		if (!this.#session) return null;
		return Math.max(0, new Date(this.#session.endsAt).getTime() - Date.now());
	}

	/**
	 * Answered / flagged counts per subject, for the tabs and the submit summary.
	 * @returns {Array<{ attemptId: string, subjectName: string, answered: number, flagged: number, total: number }>}
	 */
	get progress() {
		return (this.#session?.subjectAttempts ?? []).map((attempt) => ({
			attemptId: attempt.id,
			subjectName: attempt.subject.name,
			answered: attempt.questions.filter((q) => q.selectedOptionId).length,
			flagged: attempt.questions.filter((q) => q.isFlagged).length,
			total: attempt.questions.length,
		}));
	}

	/**
	 * What still has to reach the server, with the latest values.
	 * @returns {Array<{ attemptId: string, questionId: string, optionId: string|null, flagged: boolean }>}
	 */
	get unsentChanges() {
		return [...this.#unsent].flatMap((questionId) => {
			const found = this.#questionIndex.get(questionId);
			if (!found) return [];
			return {
				attemptId: found.attempt.id,
				questionId,
				optionId: found.question.selectedOptionId,
				flagged: found.question.isFlagged,
			};
		});
	}

	/**
	 * Call after the server accepts a change. If the student changed that
	 * question again while it was being sent, it stays unsent.
	 * @param {{ questionId: string, optionId: string|null, flagged: boolean }} change
	 */
	markSent({ questionId, optionId, flagged }) {
		const question = this.#questionIndex.get(questionId)?.question;
		if (
			question?.selectedOptionId !== optionId ||
			question?.isFlagged !== flagged
		)
			return;
		this.#unsent.delete(questionId);
		this.#persist();
	}

	/**
	 * Puts a freshly loaded exam (from loadExam()) into the store.
	 * @param {ExamSession} session
	 */
	startSession(session) {
		// Reloading the same exam must not wipe answers the server never got.
		const pending = this.#session?.id === session.id ? this.unsentChanges : [];

		this.#session = session;
		this.#position = startPosition();
		this.#results = null;
		this.#rebuildIndex();

		this.#unsent.clear();
		for (const { questionId, optionId, flagged } of pending) {
			const question = this.#questionIndex.get(questionId)?.question;
			if (!question) continue;
			question.selectedOptionId = optionId;
			question.isFlagged = flagged;
			this.#unsent.add(questionId);
		}

		this.#persist();
		bus.emit(EXAM.STARTED, { sessionId: session.id });
	}

	// Navigation: methods, not getters, because they change state.

	/** @param {number} index */
	goToSubject(index) {
		if (!this.#session?.subjectAttempts[index]) return;
		this.#position = { subjectIndex: index, questionIndex: 0 };
		this.#persist();
	}

	/** @param {number} index - within the current subject */
	goToQuestion(index) {
		if (!this.currentSubject?.questions[index]) return;
		this.#position.questionIndex = index;
		this.#persist();
	}

	nextQuestion() {
		this.goToQuestion(this.#position.questionIndex + 1);
	}

	prevQuestion() {
		this.goToQuestion(this.#position.questionIndex - 1);
	}

	/**
	 * Records an answer locally. Returns exactly what saveAnswer() needs, so
	 * the caller can persist it: `await saveAnswer(store.selectAnswer(id, opt))`.
	 * @param {string} questionId
	 * @param {string|null} optionId - null clears the answer
	 * @returns {{ attemptId: string, questionId: string, optionId: string|null } | null}
	 */
	selectAnswer(questionId, optionId) {
		const found = this.#editable(questionId);
		if (!found) return null;

		const { attempt, question } = found;

		if (optionId !== null && !question.options.some((o) => o.id === optionId)) {
			console.error("selectAnswer: option does not belong to this question");
			return null;
		}

		question.selectedOptionId = optionId;
		this.#unsent.add(questionId);
		this.#persist();
		bus.emit(EXAM.ANSWER_SAVED, { questionId, optionId });

		return { attemptId: attempt.id, questionId, optionId };
	}

	/**
	 * Flips the flag locally. Returns what setFlag() needs.
	 * @param {string} questionId
	 * @returns {{ attemptId: string, questionId: string, flagged: boolean } | null}
	 */
	toggleFlag(questionId) {
		const found = this.#editable(questionId);
		if (!found) return null;

		const { attempt, question } = found;
		question.isFlagged = !question.isFlagged;
		this.#unsent.add(questionId);
		this.#persist();
		bus.emit(EXAM.QUESTION_FLAGGED, {
			questionId,
			flagged: question.isFlagged,
		});

		return { attemptId: attempt.id, questionId, flagged: question.isFlagged };
	}

	/**
	 * Call after submitExam() succeeds. Locks the session so no more
	 * answers or flags can change, and drops the local backup.
	 */
	markSubmitted() {
		if (!this.#session) return;
		this.#session.status = "submitted";
		this.#session.submittedAt = new Date().toISOString();
		this.#unsent.clear();
		removeFromLocalStorage(SESSION_KEY);
		bus.emit(EXAM.SUBMITTED, { sessionId: this.#session.id });
	}

	clearSession() {
		this.#session = null;
		this.#position = startPosition();
		this.#questionIndex.clear();
		this.#unsent.clear();
		removeFromLocalStorage(SESSION_KEY);
	}

	// ── Results ────────────────────────────────────────────────────────────

	/** The reviewed session (scores, correct options, explanations). */
	get results() {
		return this.#results;
	}

	/** @param {ExamSession} reviewedSession - from getReview() */
	setResults(reviewedSession) {
		if (reviewedSession?.status !== "submitted") {
			console.error("setResults expects a submitted session from getReview()");
			return;
		}
		this.#results = reviewedSession;
	}

	// ── Everything ─────────────────────────────────────────────────────────

	/** On logout: forget everything this user did. */
	clearAll() {
		this.resetSetup();
		this.clearSession();
		this.#results = null;
	}

	/**
	 * Restores an unfinished exam after a page refresh.
	 * Returns true if there was one. The exam page should still call loadExam()
	 * afterwards to catch up with the server, which is the real source of truth.
	 * @returns {boolean}
	 */
	restore() {
		const saved = readFromLocalStorage(SESSION_KEY);
		if (saved?.session?.status !== "in_progress") return false;

		this.#session = saved.session;
		this.#position = saved.position ?? startPosition();
		this.#rebuildIndex();
		this.#unsent = new Set(saved.unsent ?? []);
		return true;
	}

	// ── Internal ───────────────────────────────────────────────────────────

	#rebuildIndex() {
		this.#questionIndex.clear();
		for (const attempt of this.#session?.subjectAttempts ?? []) {
			for (const question of attempt.questions) {
				this.#questionIndex.set(question.id, { attempt, question });
			}
		}
	}

	/** Finds a question that may still be changed (session in progress). */
	#editable(questionId) {
		if (!this.hasActiveSession) {
			console.error("No exam in progress");
			return null;
		}
		const found = this.#questionIndex.get(questionId);
		if (!found) console.error(`Question ${questionId} is not in this exam`);
		return found ?? null;
	}

	#persist() {
		if (this.hasActiveSession) {
			writeToLocalStorage(SESSION_KEY, {
				session: this.#session,
				position: this.#position,
				unsent: [...this.#unsent],
			});
		}
	}
}

const store = new AppStore();
store.restore();

export default store;
