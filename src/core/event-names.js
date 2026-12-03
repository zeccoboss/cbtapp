/**
 * Event names for the app-wide bus.
 *
 * Format: "domain:what-happened". Lowercase, hyphenated, past tense.
 * A name states something that already happened, never a command.
 *
 * Payload typedefs are added per event once the data shapes (session,
 * answers, results) are settled in the schema.
 */

export const AUTH = Object.freeze({
	/** The signed-in user or their role changed (login, logout, token refresh). */
	SESSION_CHANGED: "auth:session-changed",
});

export const THEME = Object.freeze({
	/** The theme preference or the applied theme changed. Payload: ThemeState (see theme-manager.js). */
	CHANGED: "theme:changed",
});

export const ROUTER = Object.freeze({
	/** A route finished mounting. Payload: { name, path }. */
	NAVIGATED: "router:navigated",
});

export const EXAM = Object.freeze({
	/** An exam session began. */
	STARTED: "exam:started",
	/** An answer was recorded for a question. */
	ANSWER_SAVED: "exam:answer-saved",
	/** A question was flagged or unflagged for review. */
	QUESTION_FLAGGED: "exam:question-flagged",
	/** Remaining time crossed the warning threshold. */
	TIME_LOW: "exam:time-low",
	/** The countdown reached zero. */
	TIME_UP: "exam:time-up",
	/** The exam was submitted, by the student or by the timer. */
	SUBMITTED: "exam:submitted",
});

export const SYNC = Object.freeze({
	/** The connection to the server came back. */
	ONLINE: "sync:online",
	/** The connection to the server was lost. */
	OFFLINE: "sync:offline",
	/** Locally saved progress finished syncing to the server. */
	COMPLETED: "sync:completed",
});
