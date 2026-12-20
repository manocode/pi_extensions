import type { SubAgentService } from '@pi-extensions/subagents';
import type { WorkflowEngine } from '@pi-extensions/workflows';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GraphEngine } from '../src/application/graph-engine.js';
import type { GraphLoader } from '../src/application/graph-loader.js';
import type { GraphDefinition, GraphUi } from '../src/domain/types.js';

describe('GraphEngine', () => {
    let loader: { loadGraph: ReturnType<typeof vi.fn> };
    let subAgentService: { callSubAgent: ReturnType<typeof vi.fn> };
    let workflowEngine: { execute: ReturnType<typeof vi.fn> };
    let ui: GraphUi & { notify: ReturnType<typeof vi.fn> };
    let engine: GraphEngine;

    beforeEach(() => {
        loader = { loadGraph: vi.fn() };
        subAgentService = { callSubAgent: vi.fn() };
        workflowEngine = { execute: vi.fn() };
        ui = { notify: vi.fn() };

        engine = new GraphEngine(
            loader as unknown as GraphLoader,
            subAgentService as unknown as SubAgentService,
            workflowEngine as unknown as WorkflowEngine,
        );
    });

    it('executes a simple DAG and returns the terminal output', async () => {
        const graph: GraphDefinition = {
            name: 'Simple DAG',
            initialNode: 'node1',
            nodes: [
                {
                    id: 'node1',
                    type: 'subagent',
                    config: { subagent: { agentName: 'agent1', prompt: 'Hello {{input}}' } },
                },
                {
                    id: 'node2',
                    type: 'output',
                    config: { output: { message: 'Finished for {{input}}' } },
                },
            ],
            edges: [{ from: 'node1', to: 'node2' }],
        };

        loader.loadGraph.mockResolvedValue(graph);
        subAgentService.callSubAgent.mockResolvedValue('Agent Response');

        const result = await engine.execute('simple-dag', 'World', ui);

        expect(subAgentService.callSubAgent).toHaveBeenCalledWith('agent1', 'Hello World');
        expect(result.result).toBe('Finished for World');
        expect(result.outputs.node1).toBe('Agent Response');
        expect(ui.notify).toHaveBeenCalledWith('Executing node: node1 (subagent)', 'info');
        expect(ui.notify).toHaveBeenCalledWith('Finished for World', 'info');
    });

    it('follows condition edges based on the condition result', async () => {
        const graph: GraphDefinition = {
            name: 'Conditional Graph',
            initialNode: 'node1',
            nodes: [
                {
                    id: 'node1',
                    type: 'subagent',
                    config: { subagent: { agentName: 'agent1', prompt: '...' } },
                },
                { id: 'cond1', type: 'condition', config: { condition: { expression: 'yes' } } },
                { id: 'node-yes', type: 'output', config: { output: { message: 'Yes path' } } },
                { id: 'node-no', type: 'output', config: { output: { message: 'No path' } } },
            ],
            edges: [
                { from: 'node1', to: 'cond1' },
                { from: 'cond1', to: 'node-yes', conditionValue: true },
                { from: 'cond1', to: 'node-no', conditionValue: false },
            ],
        };

        loader.loadGraph.mockResolvedValue(graph);
        subAgentService.callSubAgent.mockResolvedValue('This is a yes response');

        const result = await engine.execute('conditional-graph', 'World', ui);

        expect(result.result).toBe('Yes path');
        expect(ui.notify).toHaveBeenCalledWith('Yes path', 'info');
        expect(ui.notify).not.toHaveBeenCalledWith('No path', 'info');
    });

    it('throws when the maximum iteration count is exceeded', async () => {
        const graph: GraphDefinition = {
            name: 'Loop Graph',
            initialNode: 'node1',
            nodes: [
                {
                    id: 'node1',
                    type: 'subagent',
                    config: { subagent: { agentName: 'agent1', prompt: '...' } },
                },
            ],
            edges: [{ from: 'node1', to: 'node1' }],
        };

        loader.loadGraph.mockResolvedValue(graph);
        subAgentService.callSubAgent.mockResolvedValue('looping');

        await expect(engine.execute('loop-graph', 'World', ui)).rejects.toThrow('Maximum iterations reached');
    });

    it('executes workflow nodes', async () => {
        const graph: GraphDefinition = {
            name: 'Workflow Graph',
            initialNode: 'wf1',
            nodes: [
                {
                    id: 'wf1',
                    type: 'workflow',
                    config: { workflow: { workflowName: 'my-wf', input: 'wf-input' } },
                },
                { id: 'out', type: 'output', config: { output: { message: 'done' } } },
            ],
            edges: [{ from: 'wf1', to: 'out' }],
        };

        loader.loadGraph.mockResolvedValue(graph);
        workflowEngine.execute.mockResolvedValue('Workflow Result');

        const result = await engine.execute('workflow-graph', 'World', ui);

        expect(workflowEngine.execute).toHaveBeenCalledWith('my-wf', 'wf-input', expect.any(Function));
        expect(result.outputs.wf1).toBe('Workflow Result');
        expect(ui.notify).toHaveBeenCalledWith('Executing node: wf1 (workflow)', 'info');
    });

    it('honors conditional edges on non-condition nodes', async () => {
        const graph: GraphDefinition = {
            name: 'Conditional Edge Graph',
            initialNode: 'node1',
            nodes: [
                {
                    id: 'node1',
                    type: 'subagent',
                    config: { subagent: { agentName: 'agent1', prompt: '...' } },
                },
                { id: 'node-yes', type: 'output', config: { output: { message: 'Yes path' } } },
                { id: 'node-no', type: 'output', config: { output: { message: 'No path' } } },
            ],
            edges: [
                { from: 'node1', to: 'node-no', conditionValue: 'no' },
                { from: 'node1', to: 'node-yes', conditionValue: 'yes' },
            ],
        };

        loader.loadGraph.mockResolvedValue(graph);
        subAgentService.callSubAgent.mockResolvedValue('yes');

        const result = await engine.execute('conditional-edge-graph', 'World', ui);

        expect(result.result).toBe('Yes path');
        expect(ui.notify).not.toHaveBeenCalledWith('No path', 'info');
    });

    it('rejects ambiguous unconditional fan-out', async () => {
        const graph: GraphDefinition = {
            name: 'Ambiguous Graph',
            initialNode: 'node1',
            nodes: [
                {
                    id: 'node1',
                    type: 'subagent',
                    config: { subagent: { agentName: 'agent1', prompt: '...' } },
                },
                { id: 'a', type: 'output', config: { output: { message: 'A' } } },
                { id: 'b', type: 'output', config: { output: { message: 'B' } } },
            ],
            edges: [
                { from: 'node1', to: 'a' },
                { from: 'node1', to: 'b' },
            ],
        };

        loader.loadGraph.mockResolvedValue(graph);
        subAgentService.callSubAgent.mockResolvedValue('result');

        await expect(engine.execute('ambiguous-graph', 'World', ui)).rejects.toThrow('unconditional outgoing edges');
    });
});
