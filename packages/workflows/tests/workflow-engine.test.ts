import * as subagents from '@pi-extensions/subagents';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkflowEngine } from '../src/application/workflow-engine.js';

vi.mock('@pi-extensions/subagents');

describe('WorkflowEngine', () => {
    let mockTelemetry: any;
    let engine: WorkflowEngine;
    let ctx: any;

    beforeEach(() => {
        ctx = { cwd: '/tmp' };
        mockTelemetry = {
            startSpan: vi.fn().mockReturnValue({ id: 'span-123' }),
            endSpan: vi.fn(),
        };
        engine = new WorkflowEngine(ctx, mockTelemetry);
    });

    it('should track step status and duration in WorkflowTUIState', async () => {
        console.log('Running test: track step status');
        const mockWorkflow = {
            name: 'test-workflow',
            description: 'test',
            steps: [
                { id: 'step1', agent: 'agent1', prompt: 'prompt1', sequential: true },
                { id: 'step2', agent: 'agent2', prompt: 'prompt2', sequential: true },
            ],
        };

        // Mock loadWorkflow to return our mock workflow
        vi.spyOn(engine, 'loadWorkflow').mockResolvedValue(mockWorkflow as any);

        const mockSubAgentService = {
            callSubAgent: vi.fn().mockResolvedValue('Response'),
            dispose: vi.fn().mockResolvedValue(undefined),
        };
        (subagents.createSubAgentService as any).mockReturnValue(mockSubAgentService);

        const tuiStates: any[] = [];
        const onProgress = (state: any) => {
            if (state.workflowId) {
                tuiStates.push(JSON.parse(JSON.stringify(state)));
            }
        };

        await engine.execute('test-workflow', 'input', undefined, onProgress);

        // Check if we got state updates
        expect(tuiStates.length).toBeGreaterThan(0);

        // Check final state
        const finalState = tuiStates[tuiStates.length - 1];
        expect(finalState.overallStatus).toBe('Completed');
        expect(finalState.steps.step1.status).toBe('Completed');
        expect(finalState.steps.step2.status).toBe('Completed');
        expect(finalState.steps.step1.durationMs).toBeDefined();
        expect(finalState.steps.step2.durationMs).toBeDefined();
    });

    it('should handle step failures correctly', async () => {
        const mockWorkflow = {
            name: 'test-workflow',
            description: 'test',
            steps: [{ id: 'step1', agent: 'agent1', prompt: 'prompt1', sequential: true }],
        };

        vi.spyOn(engine, 'loadWorkflow').mockResolvedValue(mockWorkflow as any);

        const mockSubAgentService = {
            callSubAgent: vi.fn().mockRejectedValue(new Error('Step failed')),
            dispose: vi.fn().mockResolvedValue(undefined),
        };
        (subagents.createSubAgentService as any).mockReturnValue(mockSubAgentService);

        const tuiStates: any[] = [];
        const onProgress = (state: any) => {
            if (state.workflowId) {
                tuiStates.push(JSON.parse(JSON.stringify(state)));
            }
        };

        await expect(engine.execute('test-workflow', 'input', undefined, onProgress)).rejects.toThrow('Step failed');

        const finalState = tuiStates[tuiStates.length - 1];
        expect(finalState.overallStatus).toBe('Failed');
        expect(finalState.steps.step1.status).toBe('Failed');
        expect(finalState.steps.step1.error).toBe('Step failed');
    });

    it('should fail on a missing template output', async () => {
        const mockWorkflow = {
            name: 'test-workflow',
            description: 'test',
            steps: [{ id: 'step1', agent: 'agent1', prompt: 'Use {{missing.output}}' }],
        };

        vi.spyOn(engine, 'loadWorkflow').mockResolvedValue(mockWorkflow as any);

        const mockSubAgentService = {
            callSubAgent: vi.fn().mockResolvedValue('Response'),
            dispose: vi.fn().mockResolvedValue(undefined),
        };
        (subagents.createSubAgentService as any).mockReturnValue(mockSubAgentService);

        await expect(engine.execute('test-workflow', 'input')).rejects.toThrow(
            "Missing workflow template value '{{missing.output}}'",
        );
        expect(mockSubAgentService.callSubAgent).not.toHaveBeenCalled();
    });

    it('should track parallel steps', async () => {
        const mockWorkflow = {
            name: 'test-workflow',
            description: 'test',
            steps: [
                {
                    id: 'parallel-step',
                    parallel: [
                        { id: 'p1', agent: 'agent1', prompt: 'prompt1' },
                        { id: 'p2', agent: 'agent2', prompt: 'prompt2' },
                    ],
                    sequential: true,
                },
            ],
        };

        vi.spyOn(engine, 'loadWorkflow').mockResolvedValue(mockWorkflow as any);

        const mockSubAgentService = {
            callSubAgent: vi.fn().mockResolvedValue('Response'),
            dispose: vi.fn().mockResolvedValue(undefined),
        };
        (subagents.createSubAgentService as any).mockReturnValue(mockSubAgentService);

        const tuiStates: any[] = [];
        const onProgress = (state: any) => {
            if (state.workflowId) {
                tuiStates.push(JSON.parse(JSON.stringify(state)));
            }
        };

        await engine.execute('test-workflow', 'input', undefined, onProgress);

        const finalState = tuiStates[tuiStates.length - 1];
        expect(finalState.steps['parallel-step'].status).toBe('Completed');
        expect(finalState.steps.p1.status).toBe('Completed');
        expect(finalState.steps.p2.status).toBe('Completed');
    });
});
