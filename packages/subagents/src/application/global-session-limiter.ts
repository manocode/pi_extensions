/**
 * Process-wide concurrency limiter shared by every sub-agent service instance.
 */
export class GlobalSessionLimiter {
    private active = 0;

    constructor(private readonly maxConcurrent: number) {}

    // Reserves one global session slot, returning false when the process-wide limit is reached.
    tryAcquire(): boolean {
        if (this.active >= this.maxConcurrent) return false;
        this.active++;
        return true;
    }

    // Releases a previously reserved global session slot.
    release(): void {
        if (this.active > 0) this.active--;
    }

    // Returns the number of globally active sessions.
    getActiveCount(): number {
        return this.active;
    }
}

export const DEFAULT_GLOBAL_MAX_CONCURRENT_SESSIONS = 10;

export const globalSessionLimiter = new GlobalSessionLimiter(DEFAULT_GLOBAL_MAX_CONCURRENT_SESSIONS);
