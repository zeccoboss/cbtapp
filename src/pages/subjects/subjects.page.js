/**
 * @file Subjects page: pick a stream, see suggestions, choose subjects, save.
 * Location: src/pages/subjects/subjects.page.js
 *
 * Saved to the database (profile stream + user_subjects) so it is
 * remembered next time, AND put in the AppStore setup for exam setup.
 */
import "./subjects.styles.css";
import { router } from "@src/router/router.js";
import { toast } from "@src/components/toast/toast.js";
import store from "@src/store/app.store.js";
import {
	getStreams,
	getSubjects,
	getRecommendedSubjects,
} from "@src/services/api/catalog.service.js";
import {
	getProfile,
	updateProfile,
	getSavedSubjects,
	saveSubjects,
} from "@src/services/api/profile.service.js";
import { SubjectsView } from "./subjects.view.js";
import { subjectsEvents } from "./subjects.events.js";
import { orderSelection } from "./subjects.helpers.js";

/** Exam setup. Route + placeholder page still to be added in routes.js. */
const NEXT_PATH = "/setup";

/**
 * @param {Object} ctx - From mount.js.
 * @param {(fn: Function) => void} ctx.onDestroy
 * @returns {Promise<HTMLElement>}
 */
export default async function SubjectsPage({ onDestroy }) {
	const view = SubjectsView();

	let destroyed = false;
	let saving = false;
	let streamRequest = 0; // newest stream pick wins if the student taps quickly

	/** streamCode → recommended subject ids, so switching back is instant. */
	const recommendedCache = new Map();

	const state = {
		/** @type {import('@src/services/api/catalog.service.js').Stream[]} */
		streams: [],
		/** @type {import('@src/services/api/catalog.service.js').Subject[]} */
		subjects: [],
		/** @type {string|null} on screen now */
		streamCode: null,
		/** @type {string|null} in the database, so we only update it when it changed */
		savedStreamCode: null,
		/** @type {string[]} */
		recommendedIds: [],
		/** @type {Set<string>} */
		selected: new Set(),
	};

	/**
	 * Recommended ids for a stream, from the cache when possible.
	 * @param {string|null} code
	 * @returns {Promise<{ data: string[]|null, error: string|null }>}
	 */
	const loadRecommendedIds = async (code) => {
		if (!code) return { data: [], error: null };
		if (recommendedCache.has(code))
			return { data: recommendedCache.get(code), error: null };

		const { data, error } = await getRecommendedSubjects(code);
		if (error) return { data: null, error };

		const ids = data.map((subject) => subject.id);
		recommendedCache.set(code, ids);
		return { data: ids, error: null };
	};

	const showReady = () => view.setState({ status: "ready", ...state });

	const load = async () => {
		view.setState({ status: "loading" });

		const results = await Promise.all([
			getStreams(),
			getSubjects(),
			getProfile(),
			getSavedSubjects(),
		]);
		if (destroyed) return;

		const failed = results.find((result) => result.error);
		if (failed) {
			view.setState({ status: "error", message: failed.error });
			return;
		}

		const [streams, subjects, profile, saved] = results;
		state.streams = streams.data;
		state.subjects = subjects.data;
		state.streamCode = profile.data.streamCode;
		state.savedStreamCode = profile.data.streamCode;
		state.selected = new Set(saved.data.map((subject) => subject.id));

		// Suggestions are a nice-to-have: if they fail, the page still works.
		const recommended = await loadRecommendedIds(state.streamCode);
		if (destroyed) return;
		state.recommendedIds = recommended.data ?? [];

		// First visit (nothing saved yet): start from the stream's suggestions.
		if (state.selected.size === 0)
			state.selected = new Set(state.recommendedIds);

		showReady();
	};

	const handlers = {
		/** Switching stream updates the suggestions only; the student's ticks stay. */
		onStreamChange: async (code) => {
			state.streamCode = code;
			const id = ++streamRequest;

			const { data, error } = await loadRecommendedIds(code);
			if (destroyed || id !== streamRequest) return; // a newer pick won

			if (error) toast({ message: error, type: "error" });
			state.recommendedIds = data ?? [];
			showReady();
		},

		onToggle: (subjectId, checked) => {
			if (checked) state.selected.add(subjectId);
			else state.selected.delete(subjectId);
			view.setSelection(state.selected);
		},

		onUseRecommended: () => {
			state.selected = new Set(state.recommendedIds);
			view.setSelection(state.selected);
		},

		onRetry: load,

		onContinue: async () => {
			if (saving || state.selected.size === 0) return; // double taps, empty picks

			saving = true;
			view.setSaving(true);

			try {
				// 1. Stream, only if the student changed it.
				if (state.streamCode !== state.savedStreamCode) {
					const { error } = await updateProfile({
						streamCode: state.streamCode,
					});
					if (error) {
						toast({ message: error, type: "error" });
						return;
					}
					state.savedStreamCode = state.streamCode;
				}

				// 2. Subjects, in on-screen order (becomes the exam's tab order).
				const ids = orderSelection(
					state.subjects,
					state.recommendedIds,
					state.selected,
				);
				const { error } = await saveSubjects(ids);
				if (error) {
					toast({ message: error, type: "error" });
					return;
				}

				// 3. Hand the choice to exam setup through the store.
				store.setStream(state.streamCode);
				store.setSubjects(ids);
				router.navigate(NEXT_PATH);
			} finally {
				saving = false;
				if (!destroyed) view.setSaving(false);
			}
		},
	};

	onDestroy(subjectsEvents(view.el, handlers));
	onDestroy(() => {
		destroyed = true;
	});

	load(); // not awaited: the skeleton shows straight away while data loads

	return view.el;
}
