/**
 * @file Calculator logic: no DOM, no styling, easy to test in the console.
 * Location: src/components/calculator/calculator.helpers.js
 *
 * Two jobs:
 *   evaluate(text)      "2+3×4"  → 14      (parser with operator precedence, no eval)
 *   press(state, key)   current state + one key → next state
 */

const OPERATORS = ["+", "-", "×", "÷"];
const TRAILING_OPERATORS = /[+\-×÷]+$/;
const MAX_LENGTH = 40;

// ── Evaluating ──────────────────────────────────────────────────────────────

// Sticky (y) = match only at the exact index we set, not anywhere later in the text.
const NUMBER = /(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/y;

/**
 * Splits "2+3×4" into [2, '+', 3, '×', 4]. Numbers become numbers, everything else stays a string.
 * @param {string} text
 * @returns {Array<number|string>}
 */
function tokenize(text) {
	const tokens = [];
	let i = 0;

	while (i < text.length) {
		const char = text[i];

		if ("+-×÷()%".includes(char)) {
			tokens.push(char);
			i += 1;
			continue;
		}

		NUMBER.lastIndex = i;
		const match = NUMBER.exec(text);
		if (!match) throw new Error("Invalid expression");

		tokens.push(Number(match[0]));
		i += match[0].length;
	}

	return tokens;
}

/**
 * Evaluates a maths expression. Throws an Error with a readable message on failure.
 *
 * Grammar (lower rows bind tighter, which is how precedence works):
 *   expression = term   (('+' | '-') term)*
 *   term       = unary  (('×' | '÷') unary)*
 *   unary      = '-' unary | postfix
 *   postfix    = primary '%'*
 *   primary    = number | '(' expression ')'
 *
 * @param {string} text
 * @returns {number}
 */
export function evaluate(text) {
	const tokens = tokenize(text);
	let pos = 0;

	const peek = () => tokens[pos];
	const next = () => tokens[pos++];

	function expression() {
		let value = term();
		while (peek() === "+" || peek() === "-") {
			const op = next();
			const right = term();
			value = op === "+" ? value + right : value - right;
		}
		return value;
	}

	function term() {
		let value = unary();
		while (peek() === "×" || peek() === "÷") {
			const op = next();
			const right = unary();
			if (op === "÷" && right === 0) throw new Error("Cannot divide by zero");
			value = op === "×" ? value * right : value / right;
		}
		return value;
	}

	function unary() {
		if (peek() === "-") {
			next();
			return -unary();
		}
		return postfix();
	}

	function postfix() {
		let value = primary();
		while (peek() === "%") {
			next();
			value /= 100;
		}
		return value;
	}

	function primary() {
		const token = next();

		if (typeof token === "number") return token;

		if (token === "(") {
			const value = expression();
			if (next() !== ")") throw new Error("Invalid expression");
			return value;
		}

		throw new Error("Invalid expression");
	}

	const result = expression();
	if (pos < tokens.length) throw new Error("Invalid expression");

	return result;
}

/**
 * Trims floating-point noise: 0.1 + 0.2 is 0.30000000000000004 in JS, shown as 0.3.
 * @param {number} value
 * @returns {string}
 */
export function formatNumber(value) {
	return Number(value.toPrecision(12)).toString();
}

// ── Keypad state ────────────────────────────────────────────────────────────

/**
 * @typedef {Object} CalcState
 * @property {string} expr           what the student has typed so far
 * @property {string|null} result    shown after "="; null while typing
 * @property {string|null} error     readable message, or null
 */

/** @returns {CalcState} */
export const initialState = () => ({ expr: "", result: null, error: null });

const isDigit = (key) => key >= "0" && key <= "9";
const isOperator = (key) => OPERATORS.includes(key);

/**
 * Applies one key to the state and returns the next state. Never mutates.
 * Keys: '0'-'9', '.', '+', '-', '×', '÷', '%', '⌫', 'C', '='
 * @param {CalcState} state
 * @param {string} key
 * @returns {CalcState}
 */
export function press(state, key) {
	// After an error, any key starts fresh.
	let current = state.error ? initialState() : state;

	if (key === "C") return initialState();

	if (key === "=") return calculate(current);

	// Just pressed "=": typing a number starts over, an operator continues from the answer.
	if (current.result !== null) {
		if (isDigit(key) || key === ".") current = initialState();
		else if (key === "⌫") return { ...current, result: null };
		else current = { expr: current.result, result: null, error: null };
	}

	const { expr } = current;
	const last = expr.at(-1);

	if (key === "⌫") return { ...current, expr: expr.slice(0, -1) };

	// Everything below adds characters, so respect the length cap.
	if (expr.length >= MAX_LENGTH) return current;

	if (isDigit(key)) {
		if (last === "%") return current;
		// Replace a lone leading zero ("0" then "5" is "5", not "05"), but keep "1.0" + "5".
		const next = /(^|[^\d.])0$/.test(expr)
			? expr.slice(0, -1) + key
			: expr + key;
		return { ...current, expr: next };
	}

	if (key === ".") {
		if (last === "%") return current;
		const segment = expr.match(/[\d.]*$/)[0];
		if (segment.includes(".")) return current;
		return { ...current, expr: segment === "" ? `${expr}0.` : `${expr}.` };
	}

	if (key === "%") {
		return /[\d%]$/.test(expr) ? { ...current, expr: expr + key } : current;
	}

	if (isOperator(key)) return { ...current, expr: addOperator(expr, key) };

	return current;
}

/** Operators replace each other, except "-" may follow × or ÷ (2×-3). */
function addOperator(expr, key) {
	if (expr === "") return key === "-" ? "-" : expr;

	const last = expr.at(-1);
	if (!isOperator(last)) return expr + key;

	if (key === "-" && (last === "×" || last === "÷")) return expr + key;

	const base = expr.replace(TRAILING_OPERATORS, "");
	return base === "" ? expr : base + key;
}

/** Handles "=": drops a dangling operator, evaluates, catches errors. */
function calculate(state) {
	if (state.result !== null) return state;

	const text = state.expr.replace(TRAILING_OPERATORS, "");
	if (text === "") return state;

	try {
		const value = evaluate(text);
		if (!Number.isFinite(value)) throw new Error("Result is too large");
		return { expr: text, result: formatNumber(value), error: null };
	} catch (error) {
		return { expr: text, result: null, error: error.message };
	}
}
