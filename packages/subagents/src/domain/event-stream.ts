/**
 * A lightweight, type-safe event stream implementation independent of Node.js EventEmitter.
 */
export class EventStream<T extends { [K in keyof T]: (...args: never[]) => void }> {
    private listeners = new Map<keyof T, Set<T[keyof T]>>();

    /**
     * Registers a listener for the specified event.
     */
    on<K extends keyof T>(event: K, callback: T[K]): void {
        let set = this.listeners.get(event);
        if (!set) {
            set = new Set();
            this.listeners.set(event, set);
        }
        set.add(callback);
    }

    /**
     * Removes a listener for the specified event.
     */
    off<K extends keyof T>(event: K, callback: T[K]): void {
        const set = this.listeners.get(event);
        if (set) {
            set.delete(callback);
        }
    }

    /**
     * Emits an event, triggering all registered listeners with the provided data.
     */
    emit<K extends keyof T>(event: K, ...args: Parameters<T[K]>): void {
        const set = this.listeners.get(event);
        if (set) {
            for (const callback of set) {
                (callback as T[K])(...args);
            }
        }
    }
}
