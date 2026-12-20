import { DefaultTelemetryClient } from '@pi-extensions/observability';
import { describe, expect, it, vi } from 'vitest';
import { AgentService } from '../src/application/agent-service.js';
import type { AgentExecutor } from '../src/domain/agent-executor.js';
import type { AgentRepository } from '../src/domain/agent-repo.js';
import type { AgentSession } from '../src/domain/agent-session.js';
import { AgentQuotaError } from '../src/domain/errors.js';

function createSession(): AgentSession {
    return {
        on: vi.fn(),
        off: vi.fn(),
        emit: vi.fn(),
        sendPrompt: vi.fn().mockResolvedValue('ok'),
        stop: vi.fn().mockResolvedValue(undefined),
        dispose: vi.fn().mockResolvedValue(undefined),
        getLastResponse: vi.fn().mockReturnValue('ok'),
    };
}

describe('AgentService global quota', () => {
    it('shares a process-wide session limit across service instances', async () => {
        const repo: AgentRepository = {
            findById: vi.fn().mockResolvedValue({
                name: 'test-agent',
                description: 'Test',
                context: 'Test',
            }),
            findAll: vi.fn().mockResolvedValue([]),
        };
        const executor: AgentExecutor = {
            createSession: vi.fn().mockResolvedValue(createSession()),
        };
        const telemetry = new DefaultTelemetryClient();
        const services = Array.from(
            { length: 10 },
            () =>
                new AgentService(repo, executor, telemetry, {
                    maxConcurrentSessions: 10,
                    pruneInterval: 60_000,
                }),
        );

        try {
            for (const service of services) {
                await service.startAgent('test-agent', 'task');
            }

            const extra = new AgentService(repo, executor, telemetry, {
                maxConcurrentSessions: 10,
                pruneInterval: 60_000,
            });
            services.push(extra);

            await expect(extra.startAgent('test-agent', 'task')).rejects.toBeInstanceOf(AgentQuotaError);
        } finally {
            await Promise.all(services.map((service) => service.dispose()));
        }
    });
});
