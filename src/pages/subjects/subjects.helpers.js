/**
 * @file Pure helpers for the subjects page. No DOM, no Supabase.
 * Location: src/pages/subjects/subjects.helpers.js
 */

/** @typedef {import('@src/services/api/catalog.service.js').Subject} Subject */

/**
 * Splits every subject into the stream's recommendations (in recommended
 * order) and everything else (alphabetical, as fetched).
 * @param {Subject[]} allSubjects
 * @param {string[]} recommendedIds
 * @returns {{ recommended: Subject[], more: Subject[] }}
 */
export function splitSubjects(allSubjects, recommendedIds) {
	const byId = new Map(allSubjects.map((subject) => [subject.id, subject]));
	const recommendedSet = new Set(recommendedIds);

	return {
		recommended: recommendedIds.map((id) => byId.get(id)).filter(Boolean),
		more: allSubjects.filter((subject) => !recommendedSet.has(subject.id)),
	};
}

/**
 * The selected ids in on-screen order: recommended first, then the rest.
 * This order becomes the tab order on the exam screen later.
 * @param {Subject[]} allSubjects
 * @param {string[]} recommendedIds
 * @param {Set<string>} selected
 * @returns {string[]}
 */
export function orderSelection(allSubjects, recommendedIds, selected) {
	const { recommended, more } = splitSubjects(allSubjects, recommendedIds);
	return [...recommended, ...more]
		.filter((subject) => selected.has(subject.id))
		.map((subject) => subject.id);
}

/**
 * @param {number} count
 * @returns {string} '1 subject selected', '5 subjects selected'
 */
export const countLabel = (count) => `${count} subject${count === 1 ? '' : 's'} selected`;
