import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SubAgentService } from '../src/application/sub-agent-service.js';
import { PiSubAgentExecutor } from '../src/infrastructure/pi-sub-agent-executor.js';
import { DefaultIdentityManager } from '@pi-extensions/identity';
import { DefaultToolRegistry, Tool } from '@pi-extensions/tools';
import { DefaultTelemetryClient } from '@pi-extensions/observability';
import { Type } from 'typebox';

// Mock createAgentSession from @earendil-works/pi-coding-agent
vi.mock('@earendil-works/pi-coding-agent', () => ({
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

    executor = new PiSubAgentExecutor(
      process.cwd(),
      telemetryClient,
      toolRegistry,
      identityManager
    );

    // Mock the repo for SubAgentService
    const mockRepo = {
      findById: vi.fn().mockResolvedValue(mockAgent),
      findAll: vi.fn().mockResolvedValue([mockAgent]),
    };

    subAgentService = new SubAgentService(
      mockRepo as any,
      executor,
      telemetryClient
    );
  });

  it('should call sub-agent and get response', async () => {
    const result = await subAgentService.callSubAgent('test-agent', 'Hello');
    expect(result).toBe('Mocked Agent Response');
  });

  it('should respect identity permissions for tool injection', async () => {
    const userId = 'user-1';
    identityManager.assignRole(userId, 'guest'); // guest should not have tool:test-tool permission based on DefaultIdentityManager's default roles (Wait, check DefaultIdentityManager)
    
    // Let's manually remove permission or just use a role that doesn't have it.
    // In DefaultIdentityManager: 'guest' has ['workflow:run'], 'user' has ['tool:execute', 'workflow:run'].
    // But PiSubAgentExecutor checks for `tool:${toolName}`. 
    // DefaultIdentityManager doesn't have `tool:test-tool` in any role by default.
    // It has 'admin' with '*' which would match.
    
    const adminId = 'admin-1';
    identityManager.assignRole(adminId, 'admin');
    
    const guestId = 'guest-1';
    identityManager.assignRole(guestId, 'guest');

    // We can't easily check if the tool was injected into the session because we mocked createAgentSession.
    // But we can check the telemetry events.
    const telemetrySpy = vi.spyOn(telemetryClient, 'recordEvent');

    await subAgentService.callSubAgent('test-agent', 'Hello', undefined, guestId);
    expect(telemetrySpy).toHaveBeenCalledWith(expect.anything(), 'tool_denied', expect.objectContaining({ toolName: 'test-tool', identityId: guestId }));
    
    telemetrySpy.mockClear();

    await subAgentService.callSubAgent('test-agent', 'Hello', undefined, adminId);
    expect(telemetrySpy).not.toHaveBeenCalledWith(expect.anything(), 'tool_denied', expect.objectContaining({ toolName: 'test-tool', identityId: adminId }));
  });
});
