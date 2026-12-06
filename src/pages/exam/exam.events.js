/**
 * @file Wires the exam page's DOM events (clicks, answers, keyboard) to its handlers.
 * Location: src/pages/exam/exam.events.js
 */
import { shortcutFor } from "./exam.helpers.js";

/**
 * @param {HTMLElement} root - the page element (view.el)
 * @param {Object} handlers
 * @param {(optionId: string|null) => void} handlers.onAnswer - null clears the answer
 * @param {(letter: string) => void} handlers.onAnswerLetter - keyboard A–E
 * @param {(index: number) => void} handlers.onSubject
 * @param {(index: number) => void} handlers.onQuestion
 * @param {() => void} handlers.onPrev
 * @param {() => void} handlers.onNext
 * @param {() => void} handlers.onFlag
 * @param {() => void} handlers.onToggleCalculator
 * @param {() => void} handlers.onOpenSubmit
 * @param {() => void} handlers.onConfirmSubmit
 * @param {() => void} handlers.onCancelSubmit
 * @returns {() => void} removes every listener
 */
export function examEvents(root, handlers) {
	const handleChange = (event) => {
		if (event.target.name === "answer") handlers.onAnswer(event.target.value);
	};

	// One delegated listener for every button on the page.
	const handleClick = (event) => {
		const target = event.target.closest("button");
		if (!target || target.disabled) return;

		const { dataset } = target;
		if (dataset.subjectIndex !== undefined)
			handlers.onSubject(Number(dataset.subjectIndex));
		else if (dataset.questionIndex !== undefined)
			handlers.onQuestion(Number(dataset.questionIndex));
		else if ("prev" in dataset) handlers.onPrev();
		else if ("next" in dataset) handlers.onNext();
		else if ("flag" in dataset) handlers.onFlag();
		else if ("clear" in dataset) handlers.onAnswer(null);
		else if ("calcToggle" in dataset) handlers.onToggleCalculator();
		else if ("submit" in dataset) handlers.onOpenSubmit();
		else if ("confirmSubmit" in dataset) handlers.onConfirmSubmit();
		else if ("cancelSubmit" in dataset) handlers.onCancelSubmit();
	};

	// On document, so shortcuts work wherever focus is on the page.
	// The calculator stops its own keydowns from reaching here (bubble phase),
	// so typing in it never triggers A-E / N / P / F.
	const handleKeydown = (event) => {
		const target = event.target;

		// Don't steal letters from text boxes or menus, or while the confirm dialog is open.
		if (
			target.closest?.(
				'textarea, select, input:not([type="radio"]):not([type="checkbox"]), dialog',
			)
		)
			return;

		const shortcut = shortcutFor(event);
		if (!shortcut) return;

		event.preventDefault();
		if (shortcut.type === "answer") handlers.onAnswerLetter(shortcut.letter);
		else if (shortcut.type === "next") handlers.onNext();
		else if (shortcut.type === "prev") handlers.onPrev();
		else handlers.onFlag();
	};

	root.addEventListener("change", handleChange);
	root.addEventListener("click", handleClick);
	document.addEventListener("keydown", handleKeydown);

	return () => {
		root.removeEventListener("change", handleChange);
		root.removeEventListener("click", handleClick);
		document.removeEventListener("keydown", handleKeydown);
	};
}
