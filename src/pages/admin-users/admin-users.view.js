/**
 * @file Users list: the screen and all its states (loading, error, empty, list, confirming).
 * Location: src/pages/admin-users/admin-users.view.js
 *
 * Header, filters and pager are built once, so typing in the search box never
 * loses focus. Only the list area is redrawn when the state changes.
 */
import { escapeHtml } from '@src/utils/dom/escape-html.js';
import {
	PAGE_SIZE,
	ROLES,
	ROLE_FILTERS,
	confirmText,
	initialOf,
	nameOf,
	pageCount,
	subline,
} from './admin-users.helpers.js';

/**
 * @typedef {Object} UsersState
 * @property {'loading'|'ready'|'error'} status
 * @property {import('@src/services/api/user-admin.service.js').AdminUser[]} items
 * @property {number} total
 * @property {number} page
 * @property {string|null} error
 * @property {string|null} selfId                 the logged-in admin (their own role is locked)
 * @property {{ userId: string, role: string }|null} pending   a role change waiting for Confirm
 * @property {string|null} busyId                 user whose change is being saved
 */

/** @returns {{ el: HTMLElement, filters: HTMLFormElement, setState: (patch: Partial<UsersState>) => void }} */
export function AdminUsersView() {
	const el = document.createElement('section');
	el.className = 'au';
	el.innerHTML = `
    <header class="au__header">
      <h1>Users</h1>
      <p>See who is on ExamPrep and choose who can edit questions or manage users.</p>
    </header>

    <form class="au__filters" data-filters role="search">
      <select name="role" aria-label="Role">
        ${ROLE_FILTERS.map((r) => `<option value="${r.value}">${r.label}</option>`).join('')}
      </select>
      <input type="search" name="search" placeholder="Search name or email" aria-label="Search users" autocomplete="off" />
    </form>

    <div data-body aria-live="polite"></div>

    <nav class="au__pager" data-pager aria-label="Pages" hidden>
      <button type="button" class="au__btn" data-page="prev"><i class="bi bi-chevron-left" aria-hidden="true"></i><span>Previous</span></button>
      <span data-page-label></span>
      <button type="button" class="au__btn" data-page="next"><span>Next</span><i class="bi bi-chevron-right" aria-hidden="true"></i></button>
    </nav>
  `;

	const filters = el.querySelector('[data-filters]');
	const body = el.querySelector('[data-body]');
	const pager = el.querySelector('[data-pager]');
	const pageLabel = el.querySelector('[data-page-label]');
	const prevBtn = el.querySelector('[data-page="prev"]');
	const nextBtn = el.querySelector('[data-page="next"]');

	/** @type {UsersState} */
	const state = {
		status: 'loading',
		items: [],
		total: 0,
		page: 1,
		error: null,
		selfId: null,
		pending: null,
		busyId: null,
	};

	/** @param {import('@src/services/api/user-admin.service.js').AdminUser} user */
	function renderRow(user) {
		const isSelf = user.userId === state.selfId;
		const isPending = state.pending?.userId === user.userId;
		const busy = state.busyId === user.userId;
		const shownRole = isPending ? state.pending.role : user.role;

		return `
      <li class="au__row${isPending ? ' is-pending' : ''}">
        <span class="au__avatar" aria-hidden="true">${escapeHtml(initialOf(user))}</span>
        <div class="au__who">
          <strong class="au__name">${escapeHtml(nameOf(user))}${isSelf ? ' <span class="au__you">You</span>' : ''}</strong>
          <span class="au__sub">${escapeHtml(subline(user))}</span>
        </div>
        <select class="au__role" data-role-for="${escapeHtml(user.userId)}" aria-label="Role for ${escapeHtml(nameOf(user))}"
                ${isSelf || busy ? 'disabled' : ''} ${isSelf ? 'title="You can\'t change your own role"' : ''}>
          ${ROLES.map((r) => `<option value="${r.value}" ${r.value === shownRole ? 'selected' : ''}>${r.label}</option>`).join('')}
        </select>
        ${
					isPending
						? `<div class="au__confirm" role="alert">
                 <p>${escapeHtml(confirmText(user, state.pending.role))}</p>
                 <div class="au__confirm-actions">
                   <button type="button" class="au__btn au__btn--primary" data-confirm ${busy ? 'disabled' : ''}>${busy ? 'Saving…' : 'Confirm'}</button>
                   <button type="button" class="au__btn" data-cancel ${busy ? 'disabled' : ''}>Cancel</button>
                 </div>
               </div>`
						: ''
				}
      </li>`;
	}

	function renderBody() {
		if (state.status === 'error') {
			body.innerHTML = `
        <div class="au__note" role="alert">
          <p>${escapeHtml(state.error)}</p>
          <button type="button" class="au__btn" data-retry>Try again</button>
        </div>`;
			return;
		}

		if (state.status === 'loading' && state.items.length === 0) {
			body.innerHTML = '<p class="au__note">Loading users…</p>';
			return;
		}

		if (state.items.length === 0) {
			body.innerHTML = '<p class="au__note">No users match these filters.</p>';
			return;
		}

		body.innerHTML = `<ul class="au__list${state.status === 'loading' ? ' is-loading' : ''}">${state.items.map(renderRow).join('')}</ul>`;
	}

	function renderPager() {
		const pages = pageCount(state.total, PAGE_SIZE);
		pager.hidden = state.status === 'error' || state.total <= PAGE_SIZE;
		pageLabel.textContent = `Page ${state.page} of ${pages} · ${state.total} users`;
		prevBtn.disabled = state.page <= 1;
		nextBtn.disabled = state.page >= pages;
	}

	/** @param {Partial<UsersState>} patch */
	function setState(patch) {
		const startedPending = patch.pending && patch.pending.userId !== state.pending?.userId;

		Object.assign(state, patch);
		body.setAttribute('aria-busy', String(state.status === 'loading'));
		renderBody();
		renderPager();

		// The list was redrawn, so put the cursor on Confirm for keyboard and screen-reader users.
		if (startedPending) body.querySelector('[data-confirm]')?.focus();
	}

	renderBody();

	return { el, filters, setState };
}
