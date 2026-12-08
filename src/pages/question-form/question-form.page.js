/**
 * @file Question form (orchestrator): loads what it needs, saves, then goes back to the list.
 * Location: src/pages/question-form/question-form.page.js
 *
 * One page for both routes:
 *   /admin/questions/new   no params.id  → empty form
 *   /admin/questions/:id   params.id     → form filled from the database
 */
import './question-form.styles.css';
import { router } from '@src/router/router.js';
import { getSubjects } from '@src/services/api/catalog.service.js';
import { getQuestion, saveQuestion } from '@src/services/api/question-admin.service.js';
import { toast } from '@src/components/toast/toast.js';
import { loadMath } from '@src/utils/dom/render-math.js';
import { QuestionFormView } from './question-form.view.js';
import { questionFormEvents } from './question-form.events.js';
import {
	blankQuestion,
	fromQuestion,
	readForm,
	toPayload,
	validateQuestion,
} from './question-form.helpers.js';

const LIST_PATH = '/admin/questions';

/**
 * @param {Object} ctx - From mount.js.
 * @param {{ id?: string }} ctx.params
 * @param {(fn: Function) => void} ctx.onDestroy
 * @returns {Promise<HTMLElement>}
 */
export default async function QuestionFormPage({ params, onDestroy }) {
	const questionId = params.id ?? null;
	const isEdit = questionId !== null;

	// Everything the form needs, fetched side by side. loadMath never throws.
	const [subjectsResult, questionResult] = await Promise.all([
		getSubjects(),
		isEdit ? getQuestion(questionId) : Promise.resolve(null),
		loadMath(),
	]);

	const loadError = subjectsResult.error ?? questionResult?.error ?? null;

	const view = QuestionFormView({
		subjects: subjectsResult.data,
		values: questionResult?.data ? fromQuestion(questionResult.data) : blankQuestion(),
		isEdit,
		timesUsed: questionResult?.data?.timesUsed ?? 0,
		loadError,
	});

	if (loadError) return view.el; // nothing to wire: the view shows the message and a way back

	let busy = false;
	let destroyed = false;

	const handleSubmit = async () => {
		if (busy) return; // ignore double taps

		const values = readForm(view.form);
		const fieldErrors = validateQuestion(values);

		if (Object.keys(fieldErrors).length) {
			view.setState({ fieldErrors, formError: null });
			return;
		}

		busy = true;
		view.setState({ status: 'saving', fieldErrors: {}, formError: null });

		try {
			const { error } = await saveQuestion(questionId, toPayload(values));
			if (destroyed) return;

			if (error) {
				// Includes the lock-rule messages, already written for people.
				view.setState({ status: 'idle', formError: error });
				return;
			}

			toast({ message: isEdit ? 'Changes saved.' : 'Question created.', type: 'success' });
			router.navigate(LIST_PATH);
		} catch (error) {
			console.error('Saving question failed:', error);
			if (!destroyed) view.setState({ status: 'idle', formError: 'Something went wrong. Please try again.' });
		} finally {
			busy = false;
		}
	};

	const cleanupEvents = questionFormEvents(view.form, {
		onSubmit: handleSubmit,
		onInput: view.refreshPreviews,
	});

	onDestroy(() => {
		destroyed = true;
		cleanupEvents();
	});

	view.refreshPreviews(); // an edited LaTeX question shows its formulas straight away

	return view.el;
}
