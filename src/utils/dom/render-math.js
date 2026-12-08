/**
 * @file Turns question text with $...$ maths into safe HTML.
 * Location: src/utils/dom/render-math.js
 *
 * Authors write normal text with formulas between dollar signs:
 *   "Solve $x^2 - 5x + 6 = 0$ for $x$."      inline formula
 *   "$$\\frac{a}{b}$$"                        formula on its own line
 *   "It costs \\$5"                           a literal dollar sign
 *
 * Order matters for safety: text pieces are escaped FIRST, only the maths
 * pieces go to KaTeX (which escapes its own output, with trust off).
 *
 * KaTeX is loaded on demand: call `await loadMath()` once in a page that shows
 * questions. If it fails to load (offline on first visit), formulas show as
 * plain "$...$" text instead of breaking the page.
 */
import { escapeHtml } from "@src/utils/dom/escape-html.js";

/** @type {import('katex').default|null} */
let katex = null;

/**
 * Loads KaTeX and its stylesheet. Safe to call many times; never throws.
 * @returns {Promise<boolean>} true when formulas can be rendered
 */
export async function loadMath() {
	if (katex) return true;

	try {
		const [module] = await Promise.all([
			import("katex"),
			import("katex/dist/katex.min.css"),
		]);
		katex = module.default;
		return true;
	} catch (error) {
		console.error("Could not load KaTeX:", error);
		return false;
	}
}

/**
 * @typedef {{ type: 'text', value: string } | { type: 'math', value: string, display: boolean }} Segment
 */

/**
 * Splits text into plain pieces and maths pieces.
 * Hand-written scanner instead of one big regex: no lookbehind (older iPhones
 * choke on it) and easier to follow.
 * @param {string} text
 * @returns {Segment[]}
 */
export function splitMath(text) {
	const segments = [];
	let buffer = "";
	let i = 0;

	const flushText = () => {
		if (buffer) segments.push({ type: "text", value: buffer });
		buffer = "";
	};

	while (i < text.length) {
		const char = text[i];

		// "\$" is a literal dollar sign.
		if (char === "\\" && text[i + 1] === "$") {
			buffer += "$";
			i += 2;
			continue;
		}

		if (char === "$") {
			const display = text[i + 1] === "$";
			const delimiter = display ? "$$" : "$";
			const start = i + delimiter.length;
			const end = findClosing(text, start, delimiter);

			// No closing delimiter, or nothing inside: treat the "$" as plain text.
			if (end === -1 || end === start) {
				buffer += delimiter;
				i = start;
				continue;
			}

			flushText();
			segments.push({ type: "math", value: text.slice(start, end), display });
			i = end + delimiter.length;
			continue;
		}

		buffer += char;
		i += 1;
	}

	flushText();
	return segments;
}

/** Index of the next unescaped `delimiter` at or after `from`, or -1. */
function findClosing(text, from, delimiter) {
	for (let i = from; i < text.length; i++) {
		if (text[i] === "\\") {
			i += 1; // skip the escaped character (\$, \\, \frac's "f"...)
			continue;
		}
		if (text.startsWith(delimiter, i)) return i;
	}
	return -1;
}

/**
 * One maths piece → HTML. Falls back to the visible source if KaTeX is missing.
 * @param {{ value: string, display: boolean }} piece
 */
function renderPiece({ value, display }) {
	if (!katex) {
		const delimiter = display ? "$$" : "$";
		return escapeHtml(`${delimiter}${value}${delimiter}`);
	}

	return katex.renderToString(value, {
		displayMode: display,
		throwOnError: false, // a typo in a formula shows red source, not a crash
		strict: "ignore",
	});
}

/**
 * Text that may contain $...$ formulas → HTML that is safe for innerHTML.
 * @param {unknown} text
 * @returns {string}
 */
export function mathToHtml(text) {
	const source = String(text ?? "");
	if (!source.includes("$")) return escapeHtml(source); // fast path: most text

	return splitMath(source)
		.map((piece) =>
			piece.type === "text" ? escapeHtml(piece.value) : renderPiece(piece),
		)
		.join("");
}

/**
 * Picks the right treatment for a database field with a format column.
 * 'latex' runs through the maths renderer; 'text' is just escaped.
 * @param {unknown} text
 * @param {'text'|'latex'} [format]
 * @returns {string}
 */
export function contentToHtml(text, format = "text") {
	return format === "latex" ? mathToHtml(text) : escapeHtml(text);
}
