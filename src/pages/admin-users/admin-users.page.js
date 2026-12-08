/**
 * @file Users list (orchestrator): loads data, owns the filters and the pending role change.
 * Location: src/pages/admin-users/admin-users.page.js
 *
 * Route access is 'admin'. The guard does the real check and the SQL functions
 * check again, so this page never has to.
 *
 * Changing a role is two steps on purpose: pick it in the dropdown, then press
 * Confirm. A mis-tap on a phone can never promote someone.
 */
import './admin-users.styles.css';
import { getUserId } from '@src/services/api/auth.service.js';
import { getUsers, setUserRole } from '@src/services/api/user-admin.service.js';
import { toast } from '@src/components/toast/toast.js';
import { AdminUsersView } from './admin-users.view.js';
import { adminUsersEvents } from './admin-users.events.js';
import { PAGE_SIZE, changedText } from './admin-users.helpers.js';

/**
 * @param {Object} ctx - From mount.js.
 * @param {(fn: Function) => void} ctx.onDestroy
 * @returns {HTMLElement}
 */
export default function AdminUsersPage({ onDestroy }) {
	const view = AdminUsersView();

	/** @type {import('@src/services/api/user-admin.service.js').AdminUser[]} */
	let users = [];
	/** @type {{ userId: string, role: string }|null} */
	let pending = null;
	let page = 1;
	let destroyed = false;
	let requestId = 0; // only the newest request may update the screen

	/** Current filters, read straight from the form so the form is the single source of truth. */
	const readFilters = () => ({
		role: view.filters.elements.role.value,
		search: view.filters.elements.search.value.trim(),
	});

	const load = async () => {
		const id = ++requestId;
		view.setState({ status: 'loading', page });

		const { data, error } = await getUsers({ ...readFilters(), page, pageSize: PAGE_SIZE });
		if (destroyed || id !== requestId) return;

		if (error) {
			view.setState({ status: 'error', error });
			return;
		}

		// Filtered away everything on this page? Fall back to page 1.
		if (data.items.length === 0 && page > 1) {
			page = 1;
			load();
			return;
		}

		users = data.items;
		pending = null; // a reload clears any half-made choice
		view.setState({ status: 'ready', items: users, total: data.total, error: null, pending: null });
	};

	const handleFilterChange = () => {
		page = 1;
		load();
	};

	const handlePage = (direction) => {
		page += direction === 'next' ? 1 : -1;
		load();
	};

	const handleRoleSelect = (userId, role) => {
		const user = users.find((u) => u.userId === userId);
		if (!user) return;

		// Picking their current role again just means "never mind".
		pending = role === user.role ? null : { userId, role };
		view.setState({ pending });
	};

	const handleCancel = () => {
		pending = null;
		view.setState({ pending: null });
	};

	const handleConfirm = async () => {
		if (!pending) return;

		const { userId, role } = pending;
		const user = users.find((u) => u.userId === userId);

		view.setState({ busyId: userId });
		const { error } = await setUserRole(userId, role);
		if (destroyed) return;

		view.setState({ busyId: null });

		if (error) {
			// Includes the database's own rules ("You can't change your own role...").
			toast({ message: error, type: 'error' });
			return;
		}

		toast({ message: changedText(user, role), type: 'success' });
		load();
	};

	const cleanupEvents = adminUsersEvents(view.el, {
		onFilterChange: handleFilterChange,
		onPage: handlePage,
		onRoleSelect: handleRoleSelect,
		onConfirm: handleConfirm,
		onCancel: handleCancel,
		onRetry: load,
	});

	onDestroy(() => {
		destroyed = true;
		cleanupEvents();
	});

	// Locks the logged-in admin's own row. A failure here only means the lock is missing; the database still refuses.
	getUserId().then((selfId) => {
		if (!destroyed && selfId) view.setState({ selfId });
	});

	load();

	return view.el;
}
