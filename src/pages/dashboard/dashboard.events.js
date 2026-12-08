/**
 * @file Wires the dashboard's DOM events to its handlers.
 * Location: src/pages/dashboard/dashboard.events.js
 *
 * Links use data-navigo, which router.js already handles globally, so the
 * only thing to wire here is the retry button.
 */

/**
 * @param {HTMLElement} root - the page element (view.el)
 * @param {Object} handlers
 * @param {() => void} handlers.onRetry
 * @returns {() => void} removes every listener
 */
export function dashboardEvents(root, handlers) {
  const handleClick = (event) => {
    const target = event.target.closest('button');
    if (target && 'retry' in target.dataset) handlers.onRetry();
  };

  root.addEventListener('click', handleClick);
  return () => root.removeEventListener('click', handleClick);
}
