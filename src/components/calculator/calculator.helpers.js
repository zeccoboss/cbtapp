/**
 * @file Calculator logic: no DOM, no styling, easy to test in the console.
 * Location: src/components/calculator/calculator.helpers.js
 *
 * Three jobs:
 *   evaluate(text, { angle })  "2+3×4" → 14      (parser with operator precedence, no eval)
 *   press(state, key)          current state + one key → next state
 *   prettify(text)             what the student sees ("asin(" shows as "sin⁻¹(")
 *
 * Scientific additions: sin cos tan and their inverses, log, ln, √, powers (^),
 * factorial (!), π, e, brackets, implicit multiplication (2π, 3(4+1), 2sin(30)),
 * and a degrees/radians switch.
 */

const OPERATORS = ['+', '-', '×', '÷'];
const TRAILING_OPERATORS = /[+\-×÷]+$/;
const MAX_LENGTH = 60;

/**
 * Euler's number is stored as "ℯ", not "e", so it can never be mistaken for the
 * "e" in 1e-7. (Results like "1e-7" go back into the expression after "=".)
 */
export const EULER = 'ℯ';

/** Functions, longest names first so "asin" is tried before "sin". */
const FUNCTION_NAMES = ['asin', 'acos', 'atan', 'sin', 'cos', 'tan', 'log', 'ln', '√'];

/** Keys that type a function (or "e^(" / "10^(") and open a bracket. */
const OPENING_KEYS = new Set([
	'sin(',
	'cos(',
	'tan(',
	'asin(',
	'acos(',
	'atan(',
	'log(',
	'ln(',
	'√(',
	`${EULER}^(`,
	'10^(',
]);

const CONSTANT_KEYS = new Set(['π', EULER]);

/** Keys that need something before them to act on: x², xʸ, n!, 1/x. */
const POSTFIX_KEYS = new Set(['^', '^2', '^(-1)', '!']);

/** Characters that can end a value (so a postfix key or "%" may follow them). */
const ENDS_VALUE = new RegExp(`[\\d)π${EULER}%!]$`);

const MATH_ERROR = 'Math error';

// ── Evaluating ──────────────────────────────────────────────────────────────

// Sticky (y) = match only at the exact index we set, not anywhere later in the text.
const NUMBER = /(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/y;

/**
 * Splits "2+3×4" into [2, '+', 3, '×', 4]. Numbers become numbers; operators,
 * brackets, constants and function names stay strings.
 * @param {string} text
 * @returns {Array<number|string>}
 */
function tokenize(text) {
	const tokens = [];
	let i = 0;

	while (i < text.length) {
		const name = FUNCTION_NAMES.find((fn) => text.startsWith(fn, i));
		if (name) {
			tokens.push(name);
			i += name.length;
			continue;
		}

		const char = text[i];

		if (`+-×÷()%^!π${EULER}`.includes(char)) {
			tokens.push(char);
			i += 1;
			continue;
		}

		NUMBER.lastIndex = i;
		const match = NUMBER.exec(text);
		if (!match) throw new Error('Invalid expression');

		tokens.push(Number(match[0]));
		i += match[0].length;
	}

	return tokens;
}

/** Sin(180°) is 1.2e-16 in floating point, not 0. Anything that tiny is a rounding leftover. */
const snap = (value) => (Math.abs(value) < 1e-12 ? 0 : value);

/** @param {number} n */
function factorial(n) {
	if (!Number.isInteger(n) || n < 0 || n > 170) throw new Error(MATH_ERROR);
	let result = 1;
	for (let i = 2; i <= n; i++) result *= i;
	return result;
}

/**
 * Evaluates a maths expression. Throws an Error with a readable message on failure.
 *
 * Grammar (lower rows bind tighter, which is how precedence works):
 *   expression = term    (('+' | '-') term)*
 *   term       = unary   (('×' | '÷' | implicit) unary)*      implicit: 2π, 3(4+1)
 *   unary      = '-' unary | power
 *   power      = postfix ('^' unary)?                         right-leaning: 2^3^2 = 2^9
 *   postfix    = primary ('%' | '!')*
 *   primary    = number | 'π' | 'ℯ' | function '(' expression ')' | '(' expression ')'
 *
 * Because "power" sits below "unary", -2^2 is -(2^2) = -4, like a real calculator.
 *
 * @param {string} text
 * @param {Object} [options]
 * @param {'deg'|'rad'} [options.angle]  how sin/cos/tan read their input (default degrees)
 * @returns {number}
 */
export function evaluate(text, { angle = 'deg' } = {}) {
	const tokens = tokenize(text);
	let pos = 0;

	const peek = () => tokens[pos];
	const next = () => tokens[pos++];

	const toRadians = (value) => (angle === 'deg' ? (value * Math.PI) / 180 : value);
	const fromRadians = (value) => (angle === 'deg' ? (value * 180) / Math.PI : value);

	const needInRange = (value) => {
		if (value < -1 || value > 1) throw new Error(MATH_ERROR);
		return value;
	};
	const needPositive = (value) => {
		if (value <= 0) throw new Error(MATH_ERROR);
		return value;
	};

	/** What each function does to its argument. */
	const FUNCTIONS = {
		sin: (v) => snap(Math.sin(toRadians(v))),
		cos: (v) => snap(Math.cos(toRadians(v))),
		tan: (v) => {
			const radians = toRadians(v);
			// At 90°, 270°... cos is 0 and tan does not exist.
			if (Math.abs(Math.cos(radians)) < 1e-12) throw new Error(MATH_ERROR);
			return snap(Math.tan(radians));
		},
		asin: (v) => fromRadians(Math.asin(needInRange(v))),
		acos: (v) => fromRadians(Math.acos(needInRange(v))),
		atan: (v) => fromRadians(Math.atan(v)),
		log: (v) => Math.log10(needPositive(v)),
		ln: (v) => Math.log(needPositive(v)),
		'√': (v) => {
			if (v < 0) throw new Error(MATH_ERROR);
			return Math.sqrt(v);
		},
	};

	/** Can this token be the start of a value? (decides whether "2π" means 2×π) */
	const startsValue = (token) =>
		typeof token === 'number' ||
		token === '(' ||
		token === 'π' ||
		token === EULER ||
		token in FUNCTIONS;

	function expression() {
		let value = term();
		while (peek() === '+' || peek() === '-') {
			const op = next();
			const right = term();
			value = op === '+' ? value + right : value - right;
		}
		return value;
	}

	function term() {
		let value = unary();

		while (true) {
			const token = peek();

			if (token === '×' || token === '÷') {
				next();
				const right = unary();
				if (token === '÷' && right === 0) throw new Error('Cannot divide by zero');
				value = token === '×' ? value * right : value / right;
			} else if (startsValue(token)) {
				value *= unary(); // implicit multiplication
			} else {
				return value;
			}
		}
	}

	function unary() {
		if (peek() === '-') {
			next();
			return -unary();
		}
		return power();
	}

	function power() {
		const base = postfix();
		if (peek() !== '^') return base;

		next();
		return base ** unary(); // unary on the right: 2^-3 works, and 2^3^2 = 2^9
	}

	function postfix() {
		let value = primary();
		while (peek() === '%' || peek() === '!') {
			value = next() === '%' ? value / 100 : factorial(value);
		}
		return value;
	}

	function primary() {
		const token = next();

		if (typeof token === 'number') return token;
		if (token === 'π') return Math.PI;
		if (token === EULER) return Math.E;

		if (token === '(') return closeBracket(expression());

		if (token in FUNCTIONS) {
			if (next() !== '(') throw new Error('Invalid expression');
			return FUNCTIONS[token](closeBracket(expression()));
		}

		throw new Error('Invalid expression');
	}

	function closeBracket(value) {
		if (next() !== ')') throw new Error('Invalid expression');
		return value;
	}

	const result = expression();
	if (pos < tokens.length) throw new Error('Invalid expression');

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

/**
 * Text as the student should see it: a real minus sign, "e" for Euler's number,
 * and "sin⁻¹(" for the stored "asin(".
 * @param {string} text
 * @returns {string}
 */
export function prettify(text) {
	return text
		.replaceAll('-', '−')
		.replaceAll(EULER, 'e')
		.replaceAll('asin(', 'sin⁻¹(')
		.replaceAll('acos(', 'cos⁻¹(')
		.replaceAll('atan(', 'tan⁻¹(');
}

// ── Keypad state ────────────────────────────────────────────────────────────

/**
 * @typedef {Object} CalcState
 * @property {string} expr           what the student has typed so far
 * @property {string|null} result    shown after "=" ; null while typing
 * @property {string|null} error     readable message, or null
 * @property {'deg'|'rad'} angle     survives Clear and errors; only the DEG/RAD key changes it
 */

/** @returns {CalcState} */
export const initialState = () => ({ expr: '', result: null, error: null, angle: 'deg' });

const isDigit = (key) => key >= '0' && key <= '9' && key.length === 1;
const isOperator = (key) => OPERATORS.includes(key);

/** A key that begins a brand-new calculation when pressed right after "=". */
const startsFresh = (key) =>
	isDigit(key) || key === '.' || key === '(' || OPENING_KEYS.has(key) || CONSTANT_KEYS.has(key);

const count = (text, char) => text.split(char).length - 1;

/**
 * Applies one key to the state and returns the next state. Never mutates.
 *
 * Keys: '0'-'9', '.', '+', '-', '×', '÷', '%', '⌫', 'C', '=', 'ANGLE',
 *       '(', ')', 'π', 'ℯ', '^', '^2', '^(-1)', '!',
 *       'sin(' 'cos(' 'tan(' 'asin(' 'acos(' 'atan(' 'log(' 'ln(' '√(' 'ℯ^(' '10^('
 *
 * @param {CalcState} state
 * @param {string} key
 * @returns {CalcState}
 */
export function press(state, key) {
	// After an error, any key starts fresh (the angle setting stays).
	let current = state.error ? { ...initialState(), angle: state.angle } : state;

	if (key === 'C') return { ...initialState(), angle: current.angle };

	if (key === 'ANGLE') return { ...current, angle: current.angle === 'deg' ? 'rad' : 'deg' };

	if (key === '=') return calculate(current);

	// Just pressed "=": a new number or function starts over, an operator continues from the answer.
	if (current.result !== null) {
		if (key === '⌫') return { ...current, result: null };

		current = startsFresh(key)
			? { ...initialState(), angle: current.angle }
			: { ...current, expr: current.result, result: null };
	}

	const { expr } = current;
	const last = expr.at(-1);

	if (key === '⌫') return { ...current, expr: deleteLast(expr) };

	// Everything below adds characters, so respect the length cap.
	if (expr.length >= MAX_LENGTH) return current;

	if (isDigit(key)) {
		if (last === '%' || last === '!') return current;
		// Replace a lone leading zero ("0" then "5" is "5", not "05"), but keep "1.0" + "5".
		const next = /(^|[^\d.])0$/.test(expr) ? expr.slice(0, -1) + key : expr + key;
		return { ...current, expr: next };
	}

	if (key === '.') {
		if (last === '%' || last === '!') return current;
		const segment = expr.match(/[\d.]*$/)[0];
		if (segment.includes('.')) return current;
		return { ...current, expr: segment === '' ? `${expr}0.` : `${expr}.` };
	}

	if (key === '%') {
		return ENDS_VALUE.test(expr) ? { ...current, expr: expr + key } : current;
	}

	if (isOperator(key)) return { ...current, expr: addOperator(expr, key) };

	// Functions and constants may follow a number: "2π" and "3sin(30)" mean multiply.
	if (key === '(' || OPENING_KEYS.has(key) || CONSTANT_KEYS.has(key)) {
		return last === '.' ? current : { ...current, expr: expr + key };
	}

	if (key === ')') {
		const open = count(expr, '(') - count(expr, ')');
		// Nothing to close, or the bracket would close on an operator ("(2+)").
		if (open <= 0 || expr === '' || /[+\-×÷(^]$/.test(expr)) return current;
		return { ...current, expr: expr + key };
	}

	if (POSTFIX_KEYS.has(key)) {
		return ENDS_VALUE.test(expr) ? { ...current, expr: expr + key } : current;
	}

	return current;
}

/** Backspace removes a whole "sin(" or "^(-1)" at once, so no stray "sin" is left behind. */
function deleteLast(expr) {
	const wholeToken = /(?:asin|acos|atan|sin|cos|tan|log|ln|√|ℯ\^|10\^)\($|\^\(-1\)$/;
	return wholeToken.test(expr) ? expr.replace(wholeToken, '') : expr.slice(0, -1);
}

/** Operators replace each other, except "-" may follow × ÷ ( or ^ (2×-3, 2^-1). */
function addOperator(expr, key) {
	if (expr === '') return key === '-' ? '-' : expr;

	const last = expr.at(-1);

	// Right after "(" or "^" only a minus sign makes sense.
	if (last === '(' || last === '^') return key === '-' ? expr + key : expr;

	if (!isOperator(last)) return expr + key;

	if (key === '-' && (last === '×' || last === '÷')) return expr + key;

	const base = expr.replace(TRAILING_OPERATORS, '');
	// Nothing sensible to put the operator after ("(", "^" or an empty start): leave it.
	return base === '' || /[(^]$/.test(base) ? expr : base + key;
}

/** Handles "=": closes open brackets, drops a dangling operator, evaluates, catches errors. */
function calculate(state) {
	if (state.result !== null) return state;

	const trimmed = state.expr.replace(TRAILING_OPERATORS, '');
	if (trimmed === '') return state;

	// "sin(30" is closed for the student, so a forgotten bracket never costs a mark.
	const missing = count(trimmed, '(') - count(trimmed, ')');
	const text = missing > 0 ? trimmed + ')'.repeat(missing) : trimmed;

	try {
		const value = evaluate(text, { angle: state.angle });
		if (Number.isNaN(value)) throw new Error(MATH_ERROR);
		if (!Number.isFinite(value)) throw new Error('Result is too large');
		return { ...state, expr: text, result: formatNumber(value), error: null };
	} catch (error) {
		return { ...state, expr: text, result: null, error: error.message };
	}
}
