/**
 * @file Display titles for exam types, shared by the exam and results pages.
 * Location: src/utils/format/exam-title.js
 */

/** Exam type code → title shown to students. */
const EXAM_TITLES = { jamb: "JAMB UTME", waec: "WAEC SSCE", neco: "NECO SSCE" };

/**
 * @param {string|null} code - null = free practice
 * @returns {string}
 */
export const examTitle = (code) =>
	code ? (EXAM_TITLES[code] ?? code.toUpperCase()) : "Free practice";
