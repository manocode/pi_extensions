import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgentCallContext } from '../domain/sub-agent-session.js';
import { SubAgentService } from '../src/application/sub-agent-service.js';
import { PiSubAgentSession } from '../src/infrastructure/pi-sub-agent-session.js';

describe('SubAgentService', () => {
    let mockRepo: any;
    let mockExecutor: any;
    let mockTelemetry: any;
    let service: SubAgentService;

    beforeEach(() => {
        mockRepo = {
            findById: vi.fn().mockResolvedValue({ id: 'test-agent', name: 'Test Agent' }),
            findAll: vi.fn().mockResolvedValue([]),
        };
        mockExecutor = {
            createSession: vi.fn(),
        };
        mockTelemetry = {
            startSpan: vi.fn().mockReturnValue({ id: 'span-123' }),
            endSpan: vi.fn(),
        };

        service = new SubAgentService(mockRepo, mockExecutor, mockTelemetry);
    });

    it('should calculate depth and breadcrumbs correctly for root call', async () => {
        const mockSession = new PiSubAgentSession(
            {
                subscribe: vi.fn(),
                prompt: vi.fn(),
                dispose: vi.fn(),
                getLastAssistantText: () => 'response',
            } as any,
            'test-agent',
        );

        mockExecutor.createSession.mockResolvedValue(mockSession);

        await service.callSubAgent('test-agent', 'do something');

        const sessionCall = mockExecutor.createSession.mock.calls[0];
        const context = sessionCall[2].context as AgentCallContext;

        expect(context.agentId).toBe('test-agent');
        expect(context.depth).toBe(1);
        expect(context.breadcrumbs).toEqual(['test-agent']);
    });

    it('should calculate depth and breadcrumbs correctly for nested call', async () => {
        const mockSession = new PiSubAgentSession(
            {
                subscribe: vi.fn(),
                prompt: vi.fn(),
                dispose: vi.fn(),
                getLastAssistantText: () => 'response',
            } as any,
            'test-agent',
        );

        mockExecutor.createSession.mockResolvedValue(mockSession);

        const parentContext: AgentCallContext = {
            depth: 1,
            breadcrumbs: ['main-agent'],
            parentAgentId: undefined,
        };

        await service.callSubAgent('test-agent', 'do something', undefined, undefined, parentContext);

        const sessionCall = mockExecutor.createSession.mock.calls[0];
        const context = sessionCall[2].context as AgentCallContext;

        expect(context.agentId).toBe('test-agent');
        expect(context.depth).toBe(2);
        expect(context.breadcrumbs).toEqual(['main-agent', 'test-agent']);
        expect(context.parentAgentId).toBe('main-agent');
    });

    it('should assign metrics to PiSubAgentSession upon completion', async () => {
        const mockSession = new PiSubAgentSession(
            {
                subscribe: vi.fn(),
                prompt: vi.fn(),
                dispose: vi.fn(),
                getLastAssistantText: () => 'response',
            } as any,
            'test-agent',
        );

        mockExecutor.createSession.mockResolvedValue(mockSession);

        await service.callSubAgent('test-agent', 'do something');

        expect(mockSession.metrics).toBeDefined();
        expect(mockSession.metrics?.durationMs).toBeGreaterThanOrEqual(0);
        expect(mockSession.metrics?.startTime).toBeInstanceOf(Date);
        expect(mockSession.metrics?.endTime).toBeInstanceOf(Date);
    });
});
