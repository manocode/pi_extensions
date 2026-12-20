import * as fs from 'node:fs';
import * as path from 'node:path';
import * as yaml from 'js-yaml';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GraphLoader } from '../src/application/graph-loader.js';

describe('GraphLoader', () => {
    const testRootDir = path.join(process.cwd(), 'tests', 'fixtures');
    const graphsDir = path.join(testRootDir, '.pi', 'graphs');
    const loader = new GraphLoader([graphsDir]);

    beforeEach(() => {
        fs.mkdirSync(testRootDir, { recursive: true });
    });

    afterEach(() => {
        fs.rmSync(testRootDir, { recursive: true, force: true });
    });

    function writeGraph(graphName: string, definition: unknown): void {
        const graphDir = path.join(graphsDir, graphName);
        fs.mkdirSync(graphDir, { recursive: true });
        fs.writeFileSync(path.join(graphDir, 'GRAPH.yaml'), yaml.dump(definition));
    }

    it('loads a valid graph definition', async () => {
        writeGraph('valid-graph', {
            name: 'Valid Graph',
            initialNode: 'start',
            nodes: [{ id: 'start', type: 'output', config: { output: { message: 'done' } } }],
            edges: [],
        });

        const result = await loader.loadGraph('valid-graph');
        expect(result.name).toBe('Valid Graph');
        expect(result.initialNode).toBe('start');
    });

    it('throws if the graph file is missing', async () => {
        await expect(loader.loadGraph('missing-graph')).rejects.toThrow("Graph definition 'missing-graph' not found.");
    });

    it('throws if initialNode is missing from the nodes list', async () => {
        writeGraph('invalid-initial-node', {
            name: 'Invalid Initial Node Graph',
            initialNode: 'non-existent',
            nodes: [{ id: 'start', type: 'output', config: { output: { message: 'done' } } }],
            edges: [],
        });

        await expect(loader.loadGraph('invalid-initial-node')).rejects.toThrow(
            "Initial node 'non-existent' not found in nodes list.",
        );
    });

    it('throws if name is missing', async () => {
        writeGraph('no-name', {
            initialNode: 'start',
            nodes: [{ id: 'start', type: 'output', config: { output: { message: 'done' } } }],
            edges: [],
        });

        await expect(loader.loadGraph('no-name')).rejects.toThrow('Graph definition must have a name.');
    });

    it('throws on duplicate node ids', async () => {
        writeGraph('duplicate-node', {
            name: 'Duplicate Node',
            initialNode: 'start',
            nodes: [
                { id: 'start', type: 'output', config: { output: { message: 'one' } } },
                { id: 'start', type: 'output', config: { output: { message: 'two' } } },
            ],
            edges: [],
        });

        await expect(loader.loadGraph('duplicate-node')).rejects.toThrow("Duplicate graph node id 'start'.");
    });

    it('throws if no output node is reachable', async () => {
        writeGraph('no-output', {
            name: 'No Output',
            initialNode: 'start',
            nodes: [
                {
                    id: 'start',
                    type: 'agent',
                    config: { agent: { agentName: 'coder', prompt: 'do work' } },
                },
            ],
            edges: [],
        });

        await expect(loader.loadGraph('no-output')).rejects.toThrow('Graph must contain a reachable output node.');
    });

    it('throws if an edge references an unknown node', async () => {
        writeGraph('unknown-edge', {
            name: 'Unknown Edge',
            initialNode: 'start',
            nodes: [{ id: 'start', type: 'output', config: { output: { message: 'done' } } }],
            edges: [{ from: 'start', to: 'missing' }],
        });

        await expect(loader.loadGraph('unknown-edge')).rejects.toThrow(
            "Graph edge references unknown target node 'missing'.",
        );
    });

    it.each(['..', '../etc', 'a/b', 'a\\b', '.hidden', ''])('rejects unsafe graph name %j', async (name) => {
        await expect(loader.loadGraph(name)).rejects.toThrow('Invalid graph name');
    });

    it('searches later graph directories and lets the first one win', async () => {
        const globalGraphs = path.join(testRootDir, 'global-graphs');
        const layered = new GraphLoader([graphsDir, globalGraphs]);
        const write = (dir: string, message: string) => {
            const dirPath = path.join(dir, 'shared');
            fs.mkdirSync(dirPath, { recursive: true });
            fs.writeFileSync(
                path.join(dirPath, 'GRAPH.yaml'),
                yaml.dump({
                    name: 'Shared',
                    initialNode: 'start',
                    nodes: [{ id: 'start', type: 'output', config: { output: { message } } }],
                    edges: [],
                }),
            );
        };

        write(globalGraphs, 'from global');
        await expect(layered.loadGraph('shared')).resolves.toMatchObject({ name: 'Shared' });

        write(graphsDir, 'from project');
        const graph = await layered.loadGraph('shared');
        expect(graph.nodes[0].config?.output?.message).toBe('from project');
    });

    it('names every searched directory when a graph is missing', async () => {
        const globalGraphs = path.join(testRootDir, 'global-graphs');
        const layered = new GraphLoader([graphsDir, globalGraphs]);

        await expect(layered.loadGraph('missing')).rejects.toThrow(
            `Graph definition 'missing' not found. Searched: ${graphsDir}, ${globalGraphs}.`,
        );
    });
});
