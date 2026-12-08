import './calculator.css';
import './calculator.scientific.css'; // after calculator.css, so its few overrides win
import { EULER, initialState, press, prettify } from './calculator.helpers.js';

/**
 * Basic keypad, row by row. `wide` makes a key span two columns.
 * @type {Array<{ key: string, label?: string, icon?: string, name: string, kind: 'num'|'op'|'fn'|'equals', wide?: boolean }>}
 */
const KEYS = [
	{ key: 'C', label: 'C', name: 'Clear', kind: 'fn' },
	{ key: '⌫', icon: 'bi-backspace', name: 'Delete last', kind: 'fn' },
	{ key: '%', label: '%', name: 'Percent', kind: 'fn' },
	{ key: '÷', label: '÷', name: 'Divide', kind: 'op' },

	{ key: '7', label: '7', name: '7', kind: 'num' },
	{ key: '8', label: '8', name: '8', kind: 'num' },
	{ key: '9', label: '9', name: '9', kind: 'num' },
	{ key: '×', label: '×', name: 'Multiply', kind: 'op' },

	{ key: '4', label: '4', name: '4', kind: 'num' },
	{ key: '5', label: '5', name: '5', kind: 'num' },
	{ key: '6', label: '6', name: '6', kind: 'num' },
	{ key: '-', label: '−', name: 'Subtract', kind: 'op' },

	{ key: '1', label: '1', name: '1', kind: 'num' },
	{ key: '2', label: '2', name: '2', kind: 'num' },
	{ key: '3', label: '3', name: '3', kind: 'num' },
	{ key: '+', label: '+', name: 'Add', kind: 'op' },

	{ key: '0', label: '0', name: '0', kind: 'num', wide: true },
	{ key: '.', label: '.', name: 'Decimal point', kind: 'num' },
	{ key: '=', label: '=', name: 'Equals', kind: 'equals' },
];

/**
 * Scientific keys, 4 per row (same grid as the basic keypad). Labels are our own
 * constants, so they may contain <sup>. `alt` is what the key does while "2nd" is on.
 * `special` keys are not sent to press(): "inverse" flips the 2nd state, "angle" shows DEG/RAD.
 * @type {Array<{ key: string, label?: string, name: string, special?: 'inverse'|'angle', alt?: { key: string, label: string, name: string } }>}
 */
const SCI_KEYS = [
	{ key: 'inverse', special: 'inverse', label: '2nd', name: 'Second functions' },
	{ key: 'ANGLE', special: 'angle', name: 'Switch between degrees and radians' },
	{ key: '(', label: '(', name: 'Open bracket' },
	{ key: ')', label: ')', name: 'Close bracket' },

	{ key: 'sin(', label: 'sin', name: 'Sine', alt: { key: 'asin(', label: 'sin<sup>−1</sup>', name: 'Inverse sine' } },
	{ key: 'cos(', label: 'cos', name: 'Cosine', alt: { key: 'acos(', label: 'cos<sup>−1</sup>', name: 'Inverse cosine' } },
	{ key: 'tan(', label: 'tan', name: 'Tangent', alt: { key: 'atan(', label: 'tan<sup>−1</sup>', name: 'Inverse tangent' } },
	{ key: 'π', label: 'π', name: 'Pi' },

	{ key: 'ln(', label: 'ln', name: 'Natural logarithm', alt: { key: `${EULER}^(`, label: 'e<sup>x</sup>', name: 'e to the power of' } },
	{ key: 'log(', label: 'log', name: 'Logarithm base 10', alt: { key: '10^(', label: '10<sup>x</sup>', name: '10 to the power of' } },
	{ key: '√(', label: '√', name: 'Square root' },
	{ key: EULER, label: 'e', name: "Euler's number" },

	{ key: '^2', label: 'x<sup>2</sup>', name: 'Square' },
	{ key: '^', label: 'x<sup>y</sup>', name: 'Power' },
	{ key: '^(-1)', label: 'x<sup>−1</sup>', name: 'Reciprocal' },
	{ key: '!', label: 'n!', name: 'Factorial' },
];

/** Physical keyboard key → calculator key. */
const KEYBOARD = {
	'*': '×',
	x: '×',
	'/': '÷',
	Enter: '=',
	'=': '=',
	Backspace: '⌫',
	Delete: 'C',
	c: 'C',
	C: 'C',
	p: 'π',
};

/** Keys that exist as-is on both. */
const SAME = new Set('0123456789.+-%()^!'.split(''));

/**
 * A calculator panel for the exam screen. Hidden until open() or toggle().
 * Its state lives in this closure, so it survives closing and reopening
 * (and moving between questions) but not leaving the exam page. That includes
 * the Basic/Scientific choice and the DEG/RAD setting.
 *
 * @returns {{ el: HTMLElement, open: () => void, close: () => void, toggle: () => void, isOpen: () => boolean }}
 */
export function createCalculator() {
	const el = document.createElement('div');
	el.className = 'calc';
	el.setAttribute('role', 'dialog');
	el.setAttribute('aria-label', 'Calculator');
	el.tabIndex = -1;
	el.hidden = true;

	el.innerHTML = `
    <header class="calc__head">
      <span class="calc__title">Calculator</span>
      <div class="calc__modes" role="group" aria-label="Calculator type">
        <button type="button" class="calc__mode" data-calc-mode="basic" aria-pressed="true">Basic</button>
        <button type="button" class="calc__mode" data-calc-mode="scientific" aria-pressed="false">Scientific</button>
      </div>
      <button type="button" class="calc__close" data-calc-close aria-label="Close calculator">
        <i class="bi bi-x-lg" aria-hidden="true"></i>
      </button>
    </header>

    <output class="calc__display" aria-live="polite">
      <span class="calc__expr" data-expr></span>
      <span class="calc__main" data-main>0</span>
    </output>

    <div class="calc__keys calc__keys--sci" data-sci hidden>
      ${SCI_KEYS.map(
				(k, i) => `
        <button type="button" class="calc__key calc__key--fn calc__key--sci" data-sci-index="${i}"></button>`,
			).join('')}
    </div>

    <div class="calc__keys">
      ${KEYS.map(
				(k) => `
        <button type="button"
          class="calc__key calc__key--${k.kind}${k.wide ? ' calc__key--wide' : ''}"
          data-key="${k.key}" aria-label="${k.name}">
          ${k.icon ? `<i class="bi ${k.icon}" aria-hidden="true"></i>` : k.label}
        </button>`,
			).join('')}
    </div>
  `;

	const exprEl = el.querySelector('[data-expr]');
	const mainEl = el.querySelector('[data-main]');
	const sciEl = el.querySelector('[data-sci]');
	const modeButtons = [...el.querySelectorAll('[data-calc-mode]')];
	const sciButtons = [...el.querySelectorAll('[data-sci-index]')];

	let state = initialState();
	let scientific = false;
	let inverse = false; // the "2nd" key
	let opener = null; // whatever had focus before opening, so we can give it back

	/** Labels, names and pressed states of the scientific keys. Cheap, so it runs on every render. */
	const paintScientificKeys = () => {
		sciButtons.forEach((button, i) => {
			const def = SCI_KEYS[i];

			if (def.special === 'inverse') {
				button.textContent = def.label;
				button.setAttribute('aria-label', def.name);
				button.setAttribute('aria-pressed', String(inverse));
				return;
			}

			if (def.special === 'angle') {
				button.textContent = state.angle === 'deg' ? 'DEG' : 'RAD';
				button.setAttribute('aria-label', `${def.name}. Now using ${state.angle === 'deg' ? 'degrees' : 'radians'}`);
				button.dataset.key = def.key;
				return;
			}

			const use = inverse && def.alt ? def.alt : def;
			button.innerHTML = use.label;
			button.setAttribute('aria-label', use.name);
			button.dataset.key = use.key;
			button.dataset.alt = String(Boolean(inverse && def.alt));
		});
	};

	const render = () => {
		if (state.error) {
			exprEl.textContent = prettify(state.expr);
			mainEl.textContent = state.error;
		} else if (state.result !== null) {
			exprEl.textContent = `${prettify(state.expr)} =`;
			mainEl.textContent = prettify(state.result);
		} else {
			exprEl.textContent = '';
			mainEl.textContent = state.expr === '' ? '0' : prettify(state.expr);
		}

		el.classList.toggle('calc--error', Boolean(state.error));
		if (scientific) paintScientificKeys();
		// Keep the latest digits visible when a long expression overflows.
		mainEl.scrollLeft = mainEl.scrollWidth;
	};

	const handleKey = (key) => {
		state = press(state, key);
		render();
	};

	const setScientific = (on) => {
		scientific = on;
		inverse = false;
		sciEl.hidden = !on;
		el.classList.toggle('calc--sci', on);
		for (const button of modeButtons) {
			button.setAttribute('aria-pressed', String((button.dataset.calcMode === 'scientific') === on));
		}
		render();
	};

	const open = () => {
		if (!el.hidden) return;
		opener = document.activeElement;
		el.hidden = false;
		el.focus();
	};

	const close = () => {
		if (el.hidden) return;
		el.hidden = true;
		opener?.focus?.();
		opener = null;
	};

	const toggle = () => (el.hidden ? open() : close());

	el.addEventListener('click', (event) => {
		if (event.target.closest('[data-calc-close]')) return close();

		const mode = event.target.closest('[data-calc-mode]');
		if (mode) return setScientific(mode.dataset.calcMode === 'scientific');

		const sci = event.target.closest('[data-sci-index]');
		if (sci) {
			if (SCI_KEYS[Number(sci.dataset.sciIndex)].special === 'inverse') {
				inverse = !inverse;
				return render();
			}
			const wasInverse = sci.dataset.alt === 'true';
			handleKey(sci.dataset.key);
			// Like a real calculator, "2nd" switches itself off after one use.
			if (wasInverse) {
				inverse = false;
				render();
			}
			return;
		}

		const button = event.target.closest('[data-key]');
		if (button) handleKey(button.dataset.key);
	});

	// Keyboard works while focus is inside the panel. stopPropagation keeps
	// the exam page's own shortcuts (A-E, N, P, F) from firing while typing here.
	el.addEventListener('keydown', (event) => {
		event.stopPropagation();

		if (event.key === 'Escape') {
			event.preventDefault();
			return close();
		}

		if (event.ctrlKey || event.metaKey || event.altKey) return;

		const key = SAME.has(event.key) ? event.key : KEYBOARD[event.key];
		if (!key) return;

		event.preventDefault(); // stops Enter/Space from also "clicking" a focused button
		handleKey(key);
	});

	render();

	return { el, open, close, toggle, isOpen: () => !el.hidden };
}
