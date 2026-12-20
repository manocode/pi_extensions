import { createAgentSession } from '@earendil-works/pi-coding-agent';
import { DefaultIdentityManager } from '@pi-extensions/identity';
import { DefaultTelemetryClient } from '@pi-extensions/observability';
import { DefaultToolRegistry, type Tool } from '@pi-extensions/tools';
import { Type } from 'typebox';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SubAgentService } from '../src/application/sub-agent-service.js';
import { PiSubAgentExecutor } from '../src/infrastructure/pi-sub-agent-executor.js';

// Mock createAgentSession from @earendil-works/pi-coding-agent
vi.mock('@earendil-works/pi-coding-agent', () => ({
    defineTool: (tool: unknown) => tool,
    createAgentSession: vi.fn().mockResolvedValue({
        session: {
            subscribe: vi.fn().mockReturnValue(vi.fn()),
            prompt: vi.fn().mockResolvedValue(undefined),
            getLastAssistantText: vi.fn().mockReturnValue('Mocked Agent Response'),
            dispose: vi.fn().mockResolvedValue(undefined),
            on: vi.fn(),
        },
    }),
}));

describe('SubAgent Integration', () => {
    let identityManager: DefaultIdentityManager;
    let toolRegistry: DefaultToolRegistry;
    let telemetryClient: DefaultTelemetryClient;
    let executor: PiSubAgentExecutor;
    let subAgentService: SubAgentService;

    const mockAgent = {
        name: 'test-agent',
        description: 'Test Agent',
        context: 'Test Context',
        allowedTools: ['test-tool'],
        systemPrompt: 'You are a test agent.',
    };

    beforeEach(() => {
        vi.mocked(createAgentSession).mockClear();
        identityManager = new DefaultIdentityManager();
        toolRegistry = new DefaultToolRegistry();
        telemetryClient = new DefaultTelemetryClient();

        const mockTool: Tool = {
            name: 'test-tool',
            description: 'A test tool',
            inputSchema: Type.Object({ param: Type.String() }),
            execute: async (input) => `Tool result: ${input.param}`,
        };
        toolRegistry.register(mockTool);

        executor = new PiSubAgentExecutor(process.cwd(), telemetryClient, toolRegistry, identityManager);

        // Mock the repo for SubAgentService
        const mockRepo = {
            findById: vi.fn().mockResolvedValue(mockAgent),
            findAll: vi.fn().mockResolvedValue([mockAgent]),
        };

        subAgentService = new SubAgentService(mockRepo as any, executor, telemetryClient);
    });

    it('should call sub-agent and get response', async () => {
        const result = await subAgentService.callSubAgent('test-agent', 'Hello');
        expect(result).toBe('Mocked Agent Response');
    });

    it('resolves a model ID and excludes tools outside the allowlist', async () => {
        const resolver = vi.fn().mockReturnValue({
            id: 'test-model',
            name: 'Test Model',
            provider: 'test',
            api: 'openai-completions',
        });
        const hostId = 'host-agent';
        identityManager.registerIdentity({ id: hostId, name: 'Host', roles: ['user'], attributes: {} });
        const agentWithModel = { ...mockAgent, model: 'test-model' };
        const modelExecutor = new PiSubAgentExecutor(
            process.cwd(),
            telemetryClient,
            toolRegistry,
            identityManager,
            undefined,
            resolver,
            hostId,
            5000,
        );

        await modelExecutor.createSession(agentWithModel, 'Hello');

        expect(resolver).toHaveBeenCalledWith('test-model');
        expect(createAgentSession).toHaveBeenCalledWith(
            expect.objectContaining({
                model: expect.objectContaining({ id: 'test-model' }),
                tools: expect.not.arrayContaining(['bash']),
            }),
        );
    });

    it('should respect identity permissions for tool injection', async () => {
        const userId = 'user-1';
        identityManager.registerIdentity({ id: userId, name: 'User', roles: [], attributes: {} });
        identityManager.assignRole(userId, 'guest'); // guest should not have tool:test-tool permission based on DefaultIdentityManager's default roles (Wait, check DefaultIdentityManager)

        // Let's manually remove permission or just use a role that doesn't have it.
        // In DefaultIdentityManager: 'guest' has ['workflow:run'], 'user' has ['tool:execute', 'workflow:run'].
        // But PiSubAgentExecutor checks for `tool:${toolName}`.
        // DefaultIdentityManager doesn't have `tool:test-tool` in any role by default.
        // It has 'admin' with '*' which would match.

        const adminId = 'admin-1';
        identityManager.registerIdentity({ id: adminId, name: 'Admin', roles: [], attributes: {} });
        identityManager.assignRole(adminId, 'admin');

        const guestId = 'guest-1';
        identityManager.registerIdentity({ id: guestId, name: 'Guest', roles: [], attributes: {} });
        identityManager.assignRole(guestId, 'guest');

        // We can't easily check if the tool was injected into the session because we mocked createAgentSession.
        // But we can check the telemetry events.
        const telemetrySpy = vi.spyOn(telemetryClient, 'recordEvent');

        await subAgentService.callSubAgent('test-agent', 'Hello', undefined, guestId);
        expect(telemetrySpy).toHaveBeenCalledWith(
            expect.anything(),
            'tool_denied',
            expect.objectContaining({ toolName: 'test-tool', identityId: guestId }),
        );

        telemetrySpy.mockClear();

        await subAgentService.callSubAgent('test-agent', 'Hello', undefined, adminId);
        expect(telemetrySpy).not.toHaveBeenCalledWith(
            expect.anything(),
            'tool_denied',
            expect.objectContaining({ toolName: 'test-tool', identityId: adminId }),
        );
    });
});
