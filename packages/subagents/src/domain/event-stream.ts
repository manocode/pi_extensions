/**
 * A lightweight, type-safe event stream implementation independent of Node.js EventEmitter.
 */
export class EventStream<T extends Record<string, any>> {
  private listeners = new Map<keyof T, Set<Function>>();

  /**
   * Registers a listener for the specified event.
   */
  on<K extends keyof T>(event: K, callback: T[K]): void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(callback as Function);
  }

  /**
   * Removes a listener for the specified event.
   */
  off<K extends keyof T>(event: K, callback: T[K]): void {
    const set = this.listeners.get(event);
    if (set) {
      set.delete(callback as Function);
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
