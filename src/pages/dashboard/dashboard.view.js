/**
 * @file Dashboard view: continue banner, headline numbers, recent exams, subject averages.
 * Location: src/pages/dashboard/dashboard.view.js
 *
 * States: loading, error, ready (with or without any exams yet).
 * Knows about the DOM, nothing about Supabase or the store.
 */
import { escapeHtml } from '@src/utils/dom/escape-html.js';

/** @typedef {ReturnType<typeof import('./dashboard.helpers.js').buildDashboard>} Dashboard */

// ── Small templates ─────────────────────────────────────────────────────────

/** @param {string} label @param {string} value */
const stat = (label, value) => `
  <li class="dash__stat">
    <span class="dash__stat-value">${value}</span>
    <span class="dash__stat-label">${escapeHtml(label)}</span>
  </li>`;

/** @param {Dashboard['recent'][number]} exam */
const examRow = (exam) => `
  <li>
    <a class="dash__exam" href="/results/${escapeHtml(exam.id)}" data-navigo>
      <span class="dash__exam-main">
        <span class="dash__exam-title">${escapeHtml(exam.title)}</span>
        <span class="dash__exam-meta">${escapeHtml(exam.date)} · ${escapeHtml(exam.subjects.map((s) => s.name).join(', '))}</span>
      </span>
      <span class="dash__exam-score">
        ${exam.jamb ? `${exam.jamb.score}<span>/${exam.jamb.max}</span>` : `${exam.percent}<span>%</span>`}
      </span>
    </a>
  </li>`;

/** @param {Dashboard['subjects'][number]} subject */
const subjectRow = (subject) => `
  <li class="dash__subject">
    <div class="dash__subject-head">
      <span>${escapeHtml(subject.name)}</span>
      <span class="dash__subject-score">${subject.percent}%</span>
    </div>
    <div class="dash__bar" aria-hidden="true">
      <span class="dash__bar-fill" style="width: ${subject.percent}%"></span>
    </div>
    <p class="dash__subject-meta">${subject.exams} ${subject.exams === 1 ? 'exam' : 'exams'}</p>
  </li>`;

const SKELETON = `
  <div class="dash__skeleton" aria-hidden="true">
    <div class="dash__bone dash__bone--stats"></div>
    ${'<div class="dash__bone dash__bone--row"></div>'.repeat(3)}
  </div>
  <p class="dash__sr" role="status">Loading your dashboard…</p>`;

// ── View ────────────────────────────────────────────────────────────────────

export function DashboardView() {
  const el = document.createElement('section');
  el.className = 'dash';

  /** @param {Dashboard} dashboard @param {boolean} hasActiveExam */
  const renderReady = (dashboard, hasActiveExam) => {
    const hasExams = dashboard.examsTaken > 0;

    el.innerHTML = `
      <header class="dash__header">
        <h1>Dashboard</h1>
        <p>How your practice is going.</p>
      </header>

      ${
        hasActiveExam
          ? `<a class="dash__continue" href="/exam" data-navigo>
              <i class="bi bi-play-circle" aria-hidden="true"></i>
              <span>You have an exam in progress.</span>
              <strong>Continue</strong>
            </a>`
          : ''
      }

      ${
        hasExams
          ? `<ul class="dash__stats">
              ${stat('Exams taken', dashboard.examsTaken)}
              ${stat('Average score', `${dashboard.averagePercent}%`)}
              ${stat('Best score', `${dashboard.bestPercent}%`)}
            </ul>

            <div class="dash__columns">
              <section aria-labelledby="dash-recent-title">
                <div class="dash__section-head">
                  <h2 id="dash-recent-title">Recent exams</h2>
                  <a href="/history" data-navigo class="dash__link">See all</a>
                </div>
                <ul class="dash__list">${dashboard.recent.map(examRow).join('')}</ul>
              </section>

              <section aria-labelledby="dash-subjects-title">
                <div class="dash__section-head">
                  <h2 id="dash-subjects-title">Subject averages</h2>
                </div>
                <p class="dash__hint">Weakest first, so you know what to practise.</p>
                <ul class="dash__list">${dashboard.subjects.map(subjectRow).join('')}</ul>
              </section>
            </div>`
          : `<div class="dash__empty">
              <i class="bi bi-journal-check" aria-hidden="true"></i>
              <p>No submitted exams yet. Your scores will show up here.</p>
            </div>`
      }

      <div class="dash__actions">
        <a href="/setup" data-navigo class="btn btn--primary">Practice now</a>
      </div>`;
  };

  /** @param {string} message */
  const renderError = (message) => {
    el.innerHTML = `
      <div class="dash__empty" role="alert">
        <i class="bi bi-exclamation-circle" aria-hidden="true"></i>
        <p>${escapeHtml(message)}</p>
        <button type="button" class="btn btn--primary" data-retry>Try again</button>
      </div>`;
  };

  /**
   * @param {{ status: 'loading' } | { status: 'error', message: string }
   *   | { status: 'ready', dashboard: Dashboard, hasActiveExam: boolean }} state
   */
  const setState = (state) => {
    el.setAttribute('aria-busy', String(state.status === 'loading'));

    if (state.status === 'loading') el.innerHTML = SKELETON;
    else if (state.status === 'error') renderError(state.message);
    else renderReady(state.dashboard, state.hasActiveExam);
  };

  return { el, setState };
}
