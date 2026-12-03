/**
 * @file History page: the student's past exams.
 * Location: src/pages/history/history.page.js
 */
import './history.styles.css';
import { getHistory } from '@src/services/api/exam.service.js';
import { HistoryView } from './history.view.js';

/**
 * @param {Object} ctx - From mount.js.
 * @param {(fn: Function) => void} ctx.onDestroy
 * @returns {HTMLElement}
 */
export default function HistoryPage({ onDestroy }) {
	const view = HistoryView();
	let destroyed = false;
	onDestroy(() => {
		destroyed = true;
	});

	view.setState({ status: 'loading' });

	getHistory()
		.then(({ data, error }) => {
			if (destroyed) return;
			view.setState(error ? { status: 'error', error } : { status: 'ready', sessions: data });
		})
		.catch((error) => {
			console.error('History failed:', error);
			if (!destroyed) view.setState({ status: 'error', error: 'Something went wrong. Please try again.' });
		});

	return view.el;
}
