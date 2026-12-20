import { describe, expect, it, vi } from 'vitest';
import { SubAgentTimeoutError } from '../src/domain/errors.js';
import { PiSubAgentSession } from '../src/infrastructure/pi-sub-agent-session.js';

describe('PiSubAgentSession', () => {
    it('aborts and unsubscribes when a prompt exceeds its execution timeout', async () => {
        const unsubscribe = vi.fn();
        const abort = vi.fn().mockResolvedValue(undefined);
        const session = {
            subscribe: vi.fn().mockReturnValue(unsubscribe),
            prompt: vi.fn().mockReturnValue(new Promise(() => undefined)),
            abort,
            getLastAssistantText: vi.fn(),
            dispose: vi.fn().mockResolvedValue(undefined),
        };

        const subAgentSession = new PiSubAgentSession(session as never, 'test-agent', undefined, 10);

        await expect(subAgentSession.sendPrompt('hello')).rejects.toBeInstanceOf(SubAgentTimeoutError);
        expect(abort).toHaveBeenCalledOnce();
        expect(unsubscribe).toHaveBeenCalledOnce();
    });

    it('unsubscribes when a prompt rejects', async () => {
        const unsubscribe = vi.fn();
        const session = {
            subscribe: vi.fn().mockReturnValue(unsubscribe),
            prompt: vi.fn().mockRejectedValue(new Error('boom')),
            abort: vi.fn().mockResolvedValue(undefined),
            getLastAssistantText: vi.fn(),
            dispose: vi.fn().mockResolvedValue(undefined),
        };

        const subAgentSession = new PiSubAgentSession(session as never, 'test-agent');

        await expect(subAgentSession.sendPrompt('hello')).rejects.toThrow('failed to respond');
        expect(unsubscribe).toHaveBeenCalledOnce();
    });
});
