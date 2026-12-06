import "./calculator.css";
import { initialState, press } from "./calculator.helpers.js";

/**
 * Keypad layout, row by row. `wide` makes a key span two columns.
 * @type {Array<{ key: string, label?: string, icon?: string, name: string, kind: 'num'|'op'|'fn'|'equals', wide?: boolean }>}
 */
const KEYS = [
	{ key: "C", label: "C", name: "Clear", kind: "fn" },
	{ key: "⌫", icon: "bi-backspace", name: "Delete last", kind: "fn" },
	{ key: "%", label: "%", name: "Percent", kind: "fn" },
	{ key: "÷", label: "÷", name: "Divide", kind: "op" },

	{ key: "7", label: "7", name: "7", kind: "num" },
	{ key: "8", label: "8", name: "8", kind: "num" },
	{ key: "9", label: "9", name: "9", kind: "num" },
	{ key: "×", label: "×", name: "Multiply", kind: "op" },

	{ key: "4", label: "4", name: "4", kind: "num" },
	{ key: "5", label: "5", name: "5", kind: "num" },
	{ key: "6", label: "6", name: "6", kind: "num" },
	{ key: "-", label: "−", name: "Subtract", kind: "op" },

	{ key: "1", label: "1", name: "1", kind: "num" },
	{ key: "2", label: "2", name: "2", kind: "num" },
	{ key: "3", label: "3", name: "3", kind: "num" },
	{ key: "+", label: "+", name: "Add", kind: "op" },

	{ key: "0", label: "0", name: "0", kind: "num", wide: true },
	{ key: ".", label: ".", name: "Decimal point", kind: "num" },
	{ key: "=", label: "=", name: "Equals", kind: "equals" },
];

/** Physical keyboard key → calculator key. */
const KEYBOARD = {
	"*": "×",
	x: "×",
	"/": "÷",
	Enter: "=",
	"=": "=",
	Backspace: "⌫",
	Delete: "C",
	c: "C",
	C: "C",
};

/** Keys that exist as-is on both. */
const SAME = new Set("0123456789.+-%".split(""));

/**
 * A calculator panel for the exam screen. Hidden until open() or toggle().
 * Its state lives in this closure, so it survives closing and reopening
 * (and moving between questions) but not leaving the exam page.
 *
 * @returns {{ el: HTMLElement, open: () => void, close: () => void, toggle: () => void, isOpen: () => boolean }}
 */
export function createCalculator() {
	const el = document.createElement("div");
	el.className = "calc";
	el.setAttribute("role", "dialog");
	el.setAttribute("aria-label", "Calculator");
	el.tabIndex = -1;
	el.hidden = true;

	el.innerHTML = `
    <header class="calc__head">
      <span class="calc__title">Calculator</span>
      <button type="button" class="calc__close" data-calc-close aria-label="Close calculator">
        <i class="bi bi-x-lg" aria-hidden="true"></i>
      </button>
    </header>

    <output class="calc__display" aria-live="polite">
      <span class="calc__expr" data-expr></span>
      <span class="calc__main" data-main>0</span>
    </output>

    <div class="calc__keys">
      ${KEYS.map(
				(k) => `
        <button type="button"
          class="calc__key calc__key--${k.kind}${k.wide ? " calc__key--wide" : ""}"
          data-key="${k.key}" aria-label="${k.name}">
          ${k.icon ? `<i class="bi ${k.icon}" aria-hidden="true"></i>` : k.label}
        </button>`,
			).join("")}
    </div>
  `;

	const exprEl = el.querySelector("[data-expr]");
	const mainEl = el.querySelector("[data-main]");

	let state = initialState();
	let opener = null; // whatever had focus before opening, so we can give it back

	/** "-" is typed as a hyphen but shown as a proper minus sign. */
	const pretty = (text) => text.replaceAll("-", "−");

	const render = () => {
		if (state.error) {
			exprEl.textContent = pretty(state.expr);
			mainEl.textContent = state.error;
		} else if (state.result !== null) {
			exprEl.textContent = `${pretty(state.expr)} =`;
			mainEl.textContent = pretty(state.result);
		} else {
			exprEl.textContent = "";
			mainEl.textContent = state.expr === "" ? "0" : pretty(state.expr);
		}

		el.classList.toggle("calc--error", Boolean(state.error));
		// Keep the latest digits visible when a long expression overflows.
		mainEl.scrollLeft = mainEl.scrollWidth;
	};

	const handleKey = (key) => {
		state = press(state, key);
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

	el.addEventListener("click", (event) => {
		if (event.target.closest("[data-calc-close]")) return close();

		const button = event.target.closest("[data-key]");
		if (button) handleKey(button.dataset.key);
	});

	// Keyboard works while focus is inside the panel. stopPropagation keeps
	// the exam page's own shortcuts (A-E, N, P, F) from firing while typing here.
	el.addEventListener("keydown", (event) => {
		event.stopPropagation();

		if (event.key === "Escape") {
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
