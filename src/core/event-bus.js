const assertEvent = (event) => {
	if (typeof event !== "string" || event === "") {
		throw new TypeError(
			`EventBus: event name must be a non-empty string, got ${String(event)}. Check event-names.js for a typo.`,
		);
	}
};

const assertHandler = (handler) => {
	if (typeof handler !== "function") {
		throw new TypeError("EventBus: handler must be a function.");
	}
};

class EventBus {
	/** @type {Map<string, Set<Function>>} */
	#listeners = new Map();

	/**
	 * Subscribe to an event.
	 * @returns {() => void} unsubscribe function
	 */
	on(event, handler) {
		assertEvent(event);
		assertHandler(handler);

		let set = this.#listeners.get(event);
		if (!set) {
			set = new Set();
			this.#listeners.set(event, set);
		}
		set.add(handler);

		return () => this.off(event, handler);
	}

	/** Like on(), but runs once then unsubscribes itself. */
	once(event, handler) {
		assertHandler(handler);

		const wrapper = (payload) => {
			off();
			handler(payload);
		};
		wrapper.original = handler; // so off(event, handler) can still find it
		const off = this.on(event, wrapper);
		return off;
	}

	off(event, handler) {
		const set = this.#listeners.get(event);
		if (!set) return;

		for (const fn of set) {
			if (fn === handler || fn.original === handler) {
				set.delete(fn);
				break;
			}
		}
		if (set.size === 0) this.#listeners.delete(event);
	}

	/**
	 * Fire an event. One failing listener never stops the others.
	 * @returns {boolean} true if anyone was listening
	 */
	emit(event, payload) {
		assertEvent(event);

		const set = this.#listeners.get(event);
		if (!set) return false;

		// Iterate a copy: listeners may unsubscribe themselves while we loop
		for (const fn of [...set]) {
			try {
				const result = fn(payload);
				if (result instanceof Promise) {
					result.catch((error) => this.#report(event, error));
				}
			} catch (error) {
				this.#report(event, error);
			}
		}
		return true;
	}

	/** Handy for checking a page really cleaned up after itself. */
	listenerCount(event) {
		return this.#listeners.get(event)?.size ?? 0;
	}

	/**
	 * A prefixed view of the bus: scope("exam").emit("started") fires "exam:started".
	 * destroy() unsubscribes everything registered through this scope.
	 */
	scope(prefix) {
		assertEvent(prefix);
		const full = (name) => `${prefix}:${name}`;
		const offs = new Set();

		const track = (off) => {
			offs.add(off);
			return () => {
				off();
				offs.delete(off);
			};
		};

		return {
			on: (name, handler) => track(this.on(full(name), handler)),
			once: (name, handler) => track(this.once(full(name), handler)),
			off: (name, handler) => this.off(full(name), handler),
			emit: (name, payload) => this.emit(full(name), payload),
			destroy: () => {
				for (const off of offs) off();
				offs.clear();
			},
		};
	}

	#report(event, error) {
		console.error(`[EventBus] listener for "${event}" failed:`, error);
	}
}

export const bus = new EventBus();
export { EventBus };
