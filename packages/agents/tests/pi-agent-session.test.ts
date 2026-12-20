import { describe, expect, it, vi } from 'vitest';
import { AgentTimeoutError } from '../src/domain/errors.js';
import { PiAgentSession } from '../src/infrastructure/pi-agent-session.js';

describe('PiAgentSession', () => {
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

        const agentSession = new PiAgentSession(session as never, 'test-agent', undefined, 10);

        await expect(agentSession.sendPrompt('hello')).rejects.toBeInstanceOf(AgentTimeoutError);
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

        const agentSession = new PiAgentSession(session as never, 'test-agent');

        await expect(agentSession.sendPrompt('hello')).rejects.toThrow('failed to respond');
        expect(unsubscribe).toHaveBeenCalledOnce();
    });
});
