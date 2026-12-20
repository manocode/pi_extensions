import { describe, expect, it } from 'vitest';
import { GlobalSessionLimiter } from '../src/application/global-session-limiter.js';

describe('GlobalSessionLimiter', () => {
    it('caps active sessions across callers', () => {
        const limiter = new GlobalSessionLimiter(2);

        expect(limiter.tryAcquire()).toBe(true);
        expect(limiter.tryAcquire()).toBe(true);
        expect(limiter.tryAcquire()).toBe(false);
        expect(limiter.getActiveCount()).toBe(2);

        limiter.release();
        expect(limiter.getActiveCount()).toBe(1);
        expect(limiter.tryAcquire()).toBe(true);
    });

    it('ignores extra releases', () => {
        const limiter = new GlobalSessionLimiter(1);
        limiter.release();
        expect(limiter.getActiveCount()).toBe(0);
    });
});
