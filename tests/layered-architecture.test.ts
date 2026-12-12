import { describe, it, expect, vi } from 'vitest';
import { toolRegistry, Tool } from '@pi-extensions/tools';
import { DefaultPlanner } from '@pi-extensions/planning';
import { SimpleIdentityManager } from '@pi-extensions/identity';
import { telemetryClient } from '@pi-extensions/observability';
import { DefaultEvaluator } from '@pi-extensions/evaluation';
import { globalEventBus } from '@pi-extensions/core';

describe('Layered Architecture Integration', () => {
  it('should integrate all layers for a simple task', async () => {
    // 1. Setup Identity
    const identityManager = new SimpleIdentityManager();
    const agentId = 'test-agent';
    identityManager.assignRole(agentId, 'admin');
    
    expect(identityManager.hasPermission(agentId, 'tool:execute')).toBe(true);

    // 2. Setup Tool
    const mockTool: Tool = {
      id: 'weather-tool',
      name: 'weather-tool',
      description: 'Gets weather',
      schema: {},
      execute: async (args) => ({ success: true, data: 'Sunny' }),
    };
    toolRegistry.register(mockTool);
    
    const tool = toolRegistry.getTool('weather-tool');
    expect(tool).toBe(mockTool);

    // 3. Setup Planning
    const planner = new DefaultPlanner();
    const plan = await planner.plan('Check weather');
    expect(plan.goal).toBe('Check weather');
    expect(plan.steps.length).toBeGreaterThan(0);

    // 4. Setup Observability
    const span = telemetryClient.startSpan('integration-test', 'trace-123');
    span.setAttribute('test', 'true');
    
    let eventReceived = false;
    globalEventBus.subscribe('telemetry:span_completed', () => {
      eventReceived = true;
    });
    
    telemetryClient.endSpan(span);
    // Note: telemetryClient.endSpan calls recordSpan which emits to globalEventBus
    expect(eventReceived).toBe(true);

    // 5. Setup Evaluation
    const evaluator = new DefaultEvaluator();
    const evalResult = await evaluator.evaluate('Check weather', 'Sunny', 'Sunny');
    expect(evalResult.score).toBe(1.0);
  });
});
