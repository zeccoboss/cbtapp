/**
 * @file Question list (orchestrator): loads data, owns the filters, reacts to events.
 * Location: src/pages/admin-questions/admin-questions.page.js
 *
 * Route access is 'moderator'. The guard does the real check and the SQL
 * functions check again, so this page never has to.
 */
import './admin-questions.styles.css';
import { getSubjects } from '@src/services/api/catalog.service.js';
import { getQuestions, setQuestionActive } from '@src/services/api/question-admin.service.js';
import { toast } from '@src/components/toast/toast.js';
import { AdminQuestionsView } from './admin-questions.view.js';
import { adminQuestionsEvents } from './admin-questions.events.js';
import { PAGE_SIZE } from './admin-questions.helpers.js';

/**
 * @param {Object} ctx - From mount.js.
 * @param {(fn: Function) => void} ctx.onDestroy
 * @returns {HTMLElement}
 */
export default function AdminQuestionsPage({ onDestroy }) {
	const view = AdminQuestionsView();

	let page = 1;
	let destroyed = false;
	let requestId = 0; // only the newest request may update the screen

	/** Current filters, read straight from the form so the form is the single source of truth. */
	const readFilters = () => ({
		subjectId: view.filters.elements.subjectId.value,
		status: view.filters.elements.status.value,
		search: view.filters.elements.search.value.trim(),
	});

	const load = async () => {
		const id = ++requestId;
		view.setState({ status: 'loading', page });

		const { data, error } = await getQuestions({ ...readFilters(), page, pageSize: PAGE_SIZE });
		if (destroyed || id !== requestId) return;

		if (error) {
			view.setState({ status: 'error', error });
			return;
		}

		// Deleted or filtered away everything on this page? Fall back to page 1.
		if (data.items.length === 0 && page > 1) {
			page = 1;
			load();
			return;
		}

		view.setState({ status: 'ready', items: data.items, total: data.total, error: null });
	};

	const handleFilterChange = () => {
		page = 1;
		load();
	};

	const handlePage = (direction) => {
		page += direction === 'next' ? 1 : -1;
		load();
	};

	const handleToggle = async (id, makeActive) => {
		view.setState({ busyId: id });
		const { error } = await setQuestionActive(id, makeActive);
		if (destroyed) return;

		view.setState({ busyId: null });

		if (error) {
			toast({ message: error, type: 'error' });
			return;
		}

		toast({ message: makeActive ? 'Question restored.' : 'Question retired.', type: 'success' });
		load();
	};

	const cleanupEvents = adminQuestionsEvents(view.el, {
		onFilterChange: handleFilterChange,
		onPage: handlePage,
		onToggle: handleToggle,
		onRetry: load,
	});

	onDestroy(() => {
		destroyed = true;
		cleanupEvents();
	});

	// Subjects fill the dropdown; a failure here only costs the subject filter.
	getSubjects().then(({ data }) => {
		if (!destroyed && data) view.setSubjects(data);
	});

	load();

	return view.el;
}
