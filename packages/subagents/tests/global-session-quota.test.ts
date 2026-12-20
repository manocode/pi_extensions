import { DefaultTelemetryClient } from '@pi-extensions/observability';
import { describe, expect, it, vi } from 'vitest';
import { SubAgentService } from '../src/application/sub-agent-service.js';
import { SubAgentQuotaError } from '../src/domain/errors.js';
import type { SubAgentExecutor } from '../src/domain/sub-agent-executor.js';
import type { SubAgentRepository } from '../src/domain/sub-agent-repo.js';
import type { SubAgentSession } from '../src/domain/sub-agent-session.js';

function createSession(): SubAgentSession {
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

describe('SubAgentService global quota', () => {
    it('shares a process-wide session limit across service instances', async () => {
        const repo: SubAgentRepository = {
            findById: vi.fn().mockResolvedValue({
                name: 'test-agent',
                description: 'Test',
                context: 'Test',
            }),
            findAll: vi.fn().mockResolvedValue([]),
        };
        const executor: SubAgentExecutor = {
            createSession: vi.fn().mockResolvedValue(createSession()),
        };
        const telemetry = new DefaultTelemetryClient();
        const services = Array.from(
            { length: 10 },
            () =>
                new SubAgentService(repo, executor, telemetry, {
                    maxConcurrentSessions: 10,
                    pruneInterval: 60_000,
                }),
        );

        try {
            for (const service of services) {
                await service.startSubAgent('test-agent', 'task');
            }

            const extra = new SubAgentService(repo, executor, telemetry, {
                maxConcurrentSessions: 10,
                pruneInterval: 60_000,
            });
            services.push(extra);

            await expect(extra.startSubAgent('test-agent', 'task')).rejects.toBeInstanceOf(SubAgentQuotaError);
        } finally {
            await Promise.all(services.map((service) => service.dispose()));
        }
    });
});
