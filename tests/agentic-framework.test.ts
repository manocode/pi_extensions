import { describe, it, expect, vi } from 'vitest';
import { ConsoleTelemetryClient } from '../packages/observability/src/infrastructure/ConsoleTelemetryClient';
import { DefaultToolRegistry, Tool } from '../packages/tools/src/infrastructure/DefaultToolRegistry';
import { DefaultIdentityManager, Identity } from '../packages/identity/src/application/identity-manager';
import { DefaultPlanner } from '../packages/planning/src/infrastructure/DefaultPlanner';
import { LLMEvaluator } from '../packages/evaluation/src/application/llm-evaluator';
import { WorkflowEngine } from '../packages/workflows/src/application/workflow-engine';
import { PiSubAgentExecutor } from '../packages/subagents/src/infrastructure/pi-sub-agent-executor';

// Mock the subagents module
vi.mock('@pi-extensions/subagents', () => {
  return {
    createSubAgentService: vi.fn().mockReturnValue({
      callSubAgent: vi.fn().mockResolvedValue('Mocked Sub-agent Result'),
    }),
  };
});

// Mock @earendil-works/pi-coding-agent
vi.mock('@earendil-works/pi-coding-agent', () => {
  return {
    createAgentSession: vi.fn().mockResolvedValue({
      session: {
        subscribe: vi.fn().mockReturnValue(vi.fn()),
        prompt: vi.fn().mockResolvedValue({}),
        getLastAssistantText: vi.fn().mockReturnValue('Mocked Agent Response'),
        dispose: vi.fn().mockResolvedValue({}),
      },
    }),
  };
});

import * as subagents from '@pi-extensions/subagents';
import { createAgentSession } from '@earendil-works/pi-coding-agent';


describe('Agentic Framework Integration', () => {
  const telemetry = new ConsoleTelemetryClient();
  const toolRegistry = new DefaultToolRegistry();
  const identityManager = new DefaultIdentityManager();
  const planner = new DefaultPlanner();
  const evaluator = new LLMEvaluator();

  it('should register and execute a tool', async () => {
    const mockTool: Tool = {
      name: 'sum',
      description: 'Sums two numbers',
      inputSchema: { type: 'object', properties: { a: { type: 'number' }, b: { type: 'number' } } },
      execute: async ({ a, b }) => a + b,
    };

    toolRegistry.register(mockTool);
    const tool = toolRegistry.getTool('sum');
    expect(tool).toBeDefined();
    
    const result = await toolRegistry.executeTool('sum', { a: 1, b: 2 });
    expect(result).toBe(3);
  });

  it('should authorize access to tools', async () => {
    const identity: Identity = { id: 'agent-1', name: 'Agent 1', roles: ['developer'] };
    identityManager.registerIdentity(identity);

    const isAuthorized = identityManager.authorize('agent-1', 'developer');
    expect(isAuthorized).toBe(true);

    const isUnauthorized = identityManager.authorize('agent-1', 'admin');
    expect(isUnauthorized).toBe(false);
  });

  it('should decompose a goal using the planner', async () => {
    const goal = 'Implement a new feature';
    const plan = await planner.createPlan(goal);

    expect(plan.goal).toBe(goal);
    expect(plan.steps.length).toBeGreaterThan(0);
    expect(plan.steps[0].description).toContain('Analyze goal');
  });

  it('should evaluate an output', async () => {
    const output = 'The result is 42';
    const expected = 'The result is 42';
    const result = await evaluator.evaluate(output, expected);
    expect(result.passed).toBe(true);
    expect(result.score).toBe(1.0);

    const wrongOutput = 'The result is 0';
    const wrongResult = await evaluator.evaluate(wrongOutput, expected);
    expect(wrongResult.passed).toBe(false);
    expect(wrongResult.score).toBe(0.0);
  });

  it('should execute a dynamic workflow', async () => {
    const ctx = { cwd: process.cwd() };
    const engine = new WorkflowEngine(ctx, telemetry, planner);
    
    const goal = 'Test dynamic workflow';
    const agentType = 'tester';
    
    const result = await engine.executeDynamic(goal, agentType);
    
    expect(result).toContain('Mocked Sub-agent Result');
    expect(subagents.createSubAgentService).toHaveBeenCalled();
  });

  it('should handle sub-agent tool authorization in PiSubAgentExecutor', async () => {
    const executor = new PiSubAgentExecutor(
      process.cwd(),
      telemetry,
      toolRegistry,
      identityManager
    );

    const agent = {
      name: 'tester',
      description: 'Tester agent',
      context: 'Context',
      allowedTools: ['sum'],
    };

    const identity: Identity = { id: 'agent-1', name: 'Agent 1', roles: ['user'] };
    identityManager.registerIdentity(identity);

    // Register tool
    const mockTool: Tool = {
      name: 'sum',
      description: 'Sums two numbers',
      inputSchema: { type: 'object' },
      execute: async () => 3,
    };
    toolRegistry.register(mockTool);

    // Test with identity that is NOT authorized for 'tool:sum'
    // By default, identityManager.authorize('agent-1', 'tool:sum') will be false because identity only has 'user' role.
    await executor.createSession(agent, 'Test task', { identityId: 'agent-1' });
    
    // Verify that createAgentSession was called. 
    // We need to check if the tools were filtered.
    const sessionCall = vi.mocked(createAgentSession).mock.calls[0][0];
    expect(sessionCall.customTools).not.toContain(mockTool);

    // Now authorize the identity
    // The identity manager we used is DefaultIdentityManager, we can just add the role.
    // Wait, the identity object is immutable in my test, let's just register a new one.
    const adminIdentity: Identity = { id: 'admin-1', name: 'Admin', roles: ['tool:sum'] };
    identityManager.registerIdentity(adminIdentity);

    await executor.createSession(agent, 'Test task', { identityId: 'admin-1' });
    
    const adminSessionCall = vi.mocked(createAgentSession).mock.calls[1][0];
    expect(adminSessionCall.customTools).toContain(mockTool);
  });
});
