import type { SubAgentServiceConfig } from '../domain/config.js';
import type { SubAgentSession } from '../domain/sub-agent-session.js';

type SessionRecord = {
    session: SubAgentSession;
    lastAccessed: number;
};

/**
 * Encapsulates session storage and automatic cleanup.
 */
export class SessionManager {
    private readonly sessions = new Map<string, SessionRecord>();
    private readonly pruneTimer: NodeJS.Timeout;
    private readonly sessionTtl: number;

    constructor(
        config: SubAgentServiceConfig,
        private readonly onDelete?: (sessionId: string) => void,
    ) {
        this.sessionTtl = config.sessionTtl ?? 30 * 60 * 1000;
        const pruneInterval = config.pruneInterval ?? 5 * 60 * 1000;
        this.pruneTimer = setInterval(() => this.prune(), pruneInterval).unref();
    }

    // Retrieves and touches a session by ID.
    get(sessionId: string): SubAgentSession | undefined {
        const record = this.sessions.get(sessionId);
        if (record) {
            record.lastAccessed = Date.now();
            return record.session;
        }
        return undefined;
    }

    // Stores a session.
    set(sessionId: string, session: SubAgentSession): void {
        this.sessions.set(sessionId, {
            session,
            lastAccessed: Date.now(),
        });
    }

    // Disposes and removes a session by ID.
    async delete(sessionId: string): Promise<void> {
        const record = this.sessions.get(sessionId);
        if (!record) return;

        this.sessions.delete(sessionId);
        try {
            await record.session.dispose();
        } finally {
            this.onDelete?.(sessionId);
        }
    }

    // Removes expired sessions.
    private async prune(): Promise<void> {
        const now = Date.now();
        for (const [sessionId, record] of this.sessions.entries()) {
            if (now - record.lastAccessed > this.sessionTtl) {
                await this.delete(sessionId);
            }
        }
    }

    // Stops all sessions and the cleanup timer.
    async dispose(): Promise<void> {
        clearInterval(this.pruneTimer);
        const sessionIds = Array.from(this.sessions.keys());
        await Promise.allSettled(sessionIds.map((id) => this.delete(id)));
    }

    // Returns the number of active sessions.
    getActiveSessionCount(): number {
        return this.sessions.size;
    }
}
