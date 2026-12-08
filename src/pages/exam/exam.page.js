/**
 * @file Exam page: answer, flag, move between subjects, submit.
 * Location: src/pages/exam/exam.page.js
 *
 * Every change follows the AppStore pattern:
 *   const change = store.selectAnswer(id, option); // 1. UI + localStorage, instantly
 *   await saveAnswer(change);                      // 2. the database
 * so a dropped connection never loses an answer on this device. Anything the
 * server didn't get is retried by sync(): on the next change, every 15s, when
 * the browser is back online, and before submitting.
 *
 * The clock is the server's: endsAt = started_at + duration, so a refresh
 * or a closed tab doesn't give anyone extra time.
 */
import "./exam.styles.css";
import { router } from "@src/router/router.js";
import { toast } from "@src/components/toast/toast.js";
import { createCalculator } from "@src/components/calculator/calculator.js";
import { loadMath } from "@src/utils/dom/render-math.js";
import store from "@src/store/app.store.js";
import {
	loadExam,
	saveAnswer,
	setFlag,
	submitExam,
} from "@src/services/api/exam.service.js";
import { ExamView } from "./exam.view.js";
import { examEvents } from "./exam.events.js";
import { examTitle } from "@src/utils/format/exam-title";
import { LOW_TIME_MS } from "./exam.helpers.js";

/**
 * @param {Object} ctx - From mount.js.
 * @param {(fn: Function) => void} ctx.onDestroy
 * @returns {Promise<HTMLElement>}
 */
export default async function ExamPage({ onDestroy }) {
	const view = ExamView();

	// Created up here so submit() below can close it. It adds no document or
	// window listeners, so there is nothing to clean up in onDestroy.
	const calculator = createCalculator();

	let destroyed = false;
	let submitting = false;
	let warned = false;
	let timerId = null;
	let syncing = null;
	let ticks = 0;

	// ── Drawing ────────────────────────────────────────────────────────────

	const paintStatus = () => {
		const { subjectIndex, questionIndex } = store.position;
		view.showStatus({
			progress: store.progress,
			subjectIndex,
			questions: store.currentSubject.questions,
			questionIndex,
		});
	};

	const paintQuestion = () => {
		const { subjectIndex, questionIndex } = store.position;
		const attempts = store.session.subjectAttempts;
		const subject = store.currentSubject;

		view.showQuestion({
			question: store.currentQuestion,
			index: questionIndex,
			total: subject.questions.length,
			subjectName: subject.subject.name,
			isFirst: subjectIndex === 0 && questionIndex === 0,
			isLast:
				subjectIndex === attempts.length - 1 &&
				questionIndex === subject.questions.length - 1,
		});
		paintStatus();
	};

	// ── Sync ───────────────────────────────────────────────────────────────

	/** Sends unsent changes one at a time, stopping at the first failure. */
	const sendUnsent = async () => {
		while (store.hasActiveSession) {
			const [change] = store.unsentChanges;
			if (!change) break;

			const saved = await saveAnswer(change);
			if (saved.error) return saved;
			const flagged = await setFlag(change);
			if (flagged.error) return flagged;

			store.markSent(change);
		}
		return { error: null };
	};

	/** Only one send runs at a time; extra callers wait for the same one. */
	const sync = () => {
		syncing ??= sendUnsent().finally(() => {
			syncing = null;
		});
		return syncing;
	};

	const syncAndWarn = async () => {
		const { error } = await sync();
		if (error)
			toast({
				message: "Not sent yet. Saved on this device, we'll retry.",
				type: "warning",
				id: "save-failed",
			});
	};

	// ── Timer and submit ───────────────────────────────────────────────────

	const stopTimer = () => clearInterval(timerId);

	/** @param {{ auto?: boolean }} [options] - auto = the clock ran out */
	const submit = async ({ auto = false } = {}) => {
		if (submitting || !store.hasActiveSession) return;

		submitting = true;
		stopTimer();
		calculator.close();
		view.setSubmitting(true);

		const sessionId = store.session.id;

		// Stay on the page with Submit enabled, so they can retry (e.g. back online).
		const giveUp = (message) => {
			submitting = false;
			view.setSubmitting(false);
			// Restart the clock if there's time left. At zero it stays stopped,
			// so we don't hit the server every second.
			if (!destroyed && store.timeRemainingMs > 0)
				timerId = setInterval(tick, 1000);
			toast({ message, type: "error", id: "submit-failed" });
		};

		// Marking happens on the server, so answers must get there first.
		const { error: syncError } = await sync();
		if (syncError) {
			// Carry on only if the server is reachable and retrying can't help:
			// already submitted elsewhere, or time is up.
			const { data } = await loadExam(sessionId);
			const pointless =
				data?.status === "submitted" || store.timeRemainingMs === 0;
			if (!data || !pointless) {
				giveUp("Some answers haven't been sent. Check your connection.");
				return;
			}
		}

		const { error } = await submitExam(sessionId);
		if (error) {
			giveUp(`Couldn't submit: ${error}`);
			return;
		}

		store.markSubmitted();
		view.closeConfirm();
		if (auto)
			toast({
				message: "Time's up. Your exam was submitted.",
				type: "warning",
			});
		router.navigate(`/results/${sessionId}`);
	};

	const tick = () => {
		const ms = store.timeRemainingMs ?? 0;
		view.setTimer(ms, ms <= LOW_TIME_MS);

		if (!warned && ms > 0 && ms <= LOW_TIME_MS) {
			warned = true;
			toast({ message: "Five minutes left.", type: "warning", id: "time-low" });
		}
		if (ms === 0) submit({ auto: true });
		else if (++ticks % 15 === 0) syncAndWarn();
	};

	// ── Answers and navigation ─────────────────────────────────────────────

	/** @param {string|null} optionId */
	const answer = async (optionId) => {
		const change = store.selectAnswer(store.currentQuestion.id, optionId);
		if (!change) return;

		view.setAnswer(optionId);
		paintStatus();
		await syncAndWarn();
	};

	/** Next question, rolling over into the next subject at the end of one. */
	const next = () => {
		const { subjectIndex, questionIndex } = store.position;
		if (questionIndex < store.currentSubject.questions.length - 1)
			store.nextQuestion();
		else if (subjectIndex < store.session.subjectAttempts.length - 1)
			store.goToSubject(subjectIndex + 1);
		else return;
		paintQuestion();
	};

	/** Previous question, rolling back to the end of the previous subject. */
	const prev = () => {
		const { subjectIndex, questionIndex } = store.position;
		if (questionIndex > 0) store.prevQuestion();
		else if (subjectIndex > 0) {
			store.goToSubject(subjectIndex - 1);
			store.goToQuestion(store.currentSubject.questions.length - 1);
		} else return;
		paintQuestion();
	};

	const handlers = {
		onAnswer: answer,

		onAnswerLetter: (letter) => {
			const option = store.currentQuestion.options.find(
				(o) => o.label === letter,
			);
			if (option) answer(option.id);
		},

		onSubject: (index) => {
			store.goToSubject(index);
			paintQuestion();
		},

		onQuestion: (index) => {
			store.goToQuestion(index);
			paintQuestion();
		},

		onPrev: prev,
		onNext: next,

		onFlag: async () => {
			const change = store.toggleFlag(store.currentQuestion.id);
			if (!change) return;
			paintStatus();
			await syncAndWarn();
		},

		onToggleCalculator: calculator.toggle,

		onOpenSubmit: () => {
			calculator.close(); // never leave it sitting on top of the confirm dialog
			view.openConfirm(store.progress);
		},
		onCancelSubmit: () => view.closeConfirm(),
		onConfirmSubmit: () => submit(),
	};

	// ── Start ──────────────────────────────────────────────────────────────

	// store.restore() already ran at startup, so a refresh lands here with the exam.
	if (!store.hasActiveSession) {
		view.setState({ status: "empty" });
		return view.el;
	}

	// KaTeX loads on demand (never on the home page). If it fails, formulas
	// show as plain "$...$" text and the exam still works.
	await loadMath();

	view.setState({ status: "ready", title: examTitle(store.session.examType) });
	view.el.append(calculator.el);
	paintQuestion();

	tick(); // draw the clock now (and submit straight away if time already ran out)
	timerId = setInterval(tick, 1000);

	onDestroy(examEvents(view.el, handlers));

	const onOnline = () => {
		if (store.timeRemainingMs === 0) submit({ auto: true });
		else syncAndWarn();
	};
	window.addEventListener("online", onOnline);
	onDestroy(() => window.removeEventListener("online", onOnline));
	syncAndWarn(); // anything left over from before a refresh
	onDestroy(() => {
		destroyed = true;
		stopTimer();
	});

	// In the background: the server is the source of truth. If this exam was
	// already submitted (another tab or device), go to the results instead.
	const sessionId = store.session.id;
	loadExam(sessionId).then(({ data }) => {
		if (destroyed || data?.status !== "submitted") return;
		stopTimer();
		store.markSubmitted();
		router.navigate(`/results/${sessionId}`);
	});

	return view.el;
}
