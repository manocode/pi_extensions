import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WorkflowEngine } from '../src/application/workflow-engine.js';
import { WorkflowTester } from '../src/application/workflow-tester.js';
import { DefaultTelemetryClient } from '@pi-extensions/observability';
import { DefaultPlanner } from '@pi-extensions/planning';
import { Evaluator } from '@pi-extensions/evaluation';

// Mock SubAgentService
vi.mock('@pi-extensions/subagents', () => ({
  createSubAgentService: vi.fn().mockReturnValue({
    callSubAgent: vi.fn().mockResolvedValue('Mocked SubAgent Response'),
  }),
}));

describe('Workflow Integration', () => {
  let engine: WorkflowEngine;
  let tester: WorkflowTester;
  let telemetryClient: DefaultTelemetryClient;
  let planner: DefaultPlanner;
  let mockEvaluator: Evaluator;

  beforeEach(() => {
    telemetryClient = new DefaultTelemetryClient();
    planner = new DefaultPlanner();
    
    engine = new WorkflowEngine(
      { cwd: process.cwd() },
      telemetryClient,
      planner
    );

    mockEvaluator = {
      evaluate: vi.fn().mockResolvedValue({
        score: 1.0,
        feedback: 'Perfect',
        passed: true,
        metrics: {},
      }),
    };

    tester = new WorkflowTester(engine, mockEvaluator);
  });

  it('should execute dynamic workflow', async () => {
    const goal = 'Test Dynamic Goal';
    const agentType = 'test-agent';
    const result = await engine.executeDynamic(goal, agentType);
    
    expect(result).toBeDefined();
    expect(typeof result).toBe('string');
  });

  it('should test workflow with evaluator', async () => {
    // Mock loadWorkflow to avoid reading file
    vi.spyOn(engine, 'loadWorkflow').mockResolvedValue({
      steps: [
        { id: 'step1', agent: 'agent1', prompt: 'Hello', parallel: false },
      ],
    } as any);

    const result = await tester.testWorkflow('test-workflow', 'input', 'expected');
    
    expect(result.passed).toBe(true);
    expect(result.evaluation.score).toBe(1.0);
    expect(mockEvaluator.evaluate).toHaveBeenCalled();
  });
});
