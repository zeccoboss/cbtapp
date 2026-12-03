/**
 * @file 404 page for any URL no route matches.
 * Location: src/pages/not-found/not-found.page.js
 */
import './not-found.styles.css';

/** @returns {HTMLElement} */
export default function NotFoundPage() {
	const el = document.createElement('section');
	el.className = 'not-found';
	el.innerHTML = `
    <i class="bi bi-compass" aria-hidden="true"></i>
    <h1>Page not found</h1>
    <p>That link doesn't lead anywhere. It may have moved, or been typed wrong.</p>
    <a href="/subjects" data-navigo class="btn btn--primary">Go to Practice</a>
  `;
	return el;
}
