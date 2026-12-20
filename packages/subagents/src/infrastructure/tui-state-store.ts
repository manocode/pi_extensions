export interface SessionTUIState {
    isExpanded: boolean;
    isPinned: boolean;
}

/**
 * Manages the visual state of sub-agent boxes in the TUI, such as expansion and pinning.
 */
export class TUIStateStore {
    private static readonly singleton = new TUIStateStore();
    private states = new Map<string, SessionTUIState>();

    private constructor() {}

    static get instance(): TUIStateStore {
        return TUIStateStore.singleton;
    }

    // Gets the state for a specific session, returning defaults if not found.
    getState(sessionId: string): SessionTUIState {
        const state = this.states.get(sessionId);
        if (state) return state;

        const defaultState = { isExpanded: true, isPinned: false };
        this.states.set(sessionId, defaultState);
        return defaultState;
    }

    // Toggles the expansion state of a session.
    toggleExpansion(sessionId: string): boolean {
        const state = this.getState(sessionId);
        state.isExpanded = !state.isExpanded;
        return state.isExpanded;
    }

    // Toggles the pinning state of a session.
    togglePin(sessionId: string): boolean {
        const state = this.getState(sessionId);
        state.isPinned = !state.isPinned;
        return state.isPinned;
    }

    // Sets the expansion state for all sessions, respecting pinned status.
    setAllExpanded(expanded: boolean): void {
        for (const state of this.states.values()) {
            if (!state.isPinned) {
                state.isExpanded = expanded;
            }
        }
    }

    // Collapses all non-pinned sessions.
    collapseAll(): void {
        this.setAllExpanded(false);
    }

    // Expands all non-pinned sessions.
    expandAll(): void {
        this.setAllExpanded(true);
    }

    // Clears state for a specific session.
    clearSession(sessionId: string): void {
        this.states.delete(sessionId);
    }

    // Clears all session state, primarily for tests and full resets.
    clearAll(): void {
        this.states.clear();
    }
}
