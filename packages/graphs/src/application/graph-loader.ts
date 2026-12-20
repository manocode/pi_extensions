import * as fs from 'node:fs';
import { join } from 'node:path';
import { assertResourceName, resolveWithin } from '@pi-extensions/agents';
import * as yaml from 'js-yaml';
import type { GraphDefinition, GraphNode, NodeType } from '../domain/types.js';

const NODE_TYPES: readonly NodeType[] = ['agent', 'workflow', 'condition', 'output'];

/**
 * Loads and validates graph definitions from one or more graph directories, highest precedence first.
 */
export class GraphLoader {
    constructor(private readonly graphDirs: readonly string[] = [join(process.cwd(), '.pi', 'graphs')]) {}

    /**
     * Loads a graph definition by name.
     * @throws Error if the name is invalid, the graph is not found, or the definition is invalid.
     */
    async loadGraph(graphName: string): Promise<GraphDefinition> {
        assertResourceName(graphName, 'graph');
        const graphPath = this.resolveGraphFile(graphName);

        const fileContents = fs.readFileSync(graphPath, 'utf8');
        const parsed: unknown = yaml.load(fileContents);
        this.validate(parsed, graphName);

        return parsed;
    }

    // Returns the first matching GRAPH.yaml across the configured directories.
    private resolveGraphFile(graphName: string): string {
        for (const graphDir of this.graphDirs) {
            const graphPath = resolveWithin(graphDir, graphName, 'GRAPH.yaml');
            if (fs.existsSync(graphPath)) return graphPath;
        }

        throw new Error(`Graph definition '${graphName}' not found. Searched: ${this.graphDirs.join(', ')}.`);
    }

    private validate(definition: unknown, graphName: string): asserts definition is GraphDefinition {
        if (!definition || typeof definition !== 'object') {
            throw new Error(`Graph '${graphName}' must be a YAML object.`);
        }

        const candidate = definition as Partial<GraphDefinition>;
        if (typeof candidate.name !== 'string' || candidate.name.trim() === '') {
            throw new Error('Graph definition must have a name.');
        }
        if (typeof candidate.initialNode !== 'string' || candidate.initialNode.trim() === '') {
            throw new Error('Graph definition must specify an initialNode.');
        }
        if (!Array.isArray(candidate.nodes) || candidate.nodes.length === 0) {
            throw new Error('Graph definition must contain a non-empty nodes array.');
        }
        if (!Array.isArray(candidate.edges)) {
            throw new Error('Graph definition must contain an edges array.');
        }

        const nodeIds = new Set<string>();
        for (const node of candidate.nodes) {
            this.validateNode(node);
            if (nodeIds.has(node.id)) {
                throw new Error(`Duplicate graph node id '${node.id}'.`);
            }
            nodeIds.add(node.id);
        }

        if (!nodeIds.has(candidate.initialNode)) {
            throw new Error(`Initial node '${candidate.initialNode}' not found in nodes list.`);
        }

        for (const edge of candidate.edges) {
            if (!edge || typeof edge.from !== 'string' || typeof edge.to !== 'string') {
                throw new Error('Every graph edge must define string from and to values.');
            }
            if (!nodeIds.has(edge.from)) {
                throw new Error(`Graph edge references unknown source node '${edge.from}'.`);
            }
            if (!nodeIds.has(edge.to)) {
                throw new Error(`Graph edge references unknown target node '${edge.to}'.`);
            }
        }

        const reachable = this.findReachableNodes(candidate as GraphDefinition);
        const hasReachableOutput = candidate.nodes.some((node) => node.type === 'output' && reachable.has(node.id));
        if (!hasReachableOutput) {
            throw new Error('Graph must contain a reachable output node.');
        }
    }

    private validateNode(node: GraphNode): void {
        if (!node || typeof node !== 'object') {
            throw new Error('Every graph node must be an object.');
        }
        if (typeof node.id !== 'string' || node.id.trim() === '') {
            throw new Error('Every graph node must have a non-empty string id.');
        }
        if (!NODE_TYPES.includes(node.type)) {
            throw new Error(`Graph node '${node.id}' has unknown type '${String(node.type)}'.`);
        }

        switch (node.type) {
            case 'agent':
                if (!node.config?.agent?.agentName || !node.config.agent.prompt) {
                    throw new Error(`Agent node '${node.id}' requires agentName and prompt.`);
                }
                break;
            case 'workflow':
                if (!node.config?.workflow?.workflowName || !node.config.workflow.input) {
                    throw new Error(`Workflow node '${node.id}' requires workflowName and input.`);
                }
                break;
            case 'condition':
                if (!node.config?.condition?.expression) {
                    throw new Error(`Condition node '${node.id}' requires an expression.`);
                }
                break;
            case 'output':
                if (!node.config?.output?.message) {
                    throw new Error(`Output node '${node.id}' requires a message.`);
                }
                break;
        }
    }

    private findReachableNodes(graph: GraphDefinition): Set<string> {
        const reachable = new Set<string>();
        const queue = [graph.initialNode];

        while (queue.length > 0) {
            const current = queue.shift();
            if (current === undefined) break;
            if (reachable.has(current)) continue;
            reachable.add(current);

            for (const edge of graph.edges) {
                if (edge.from === current && !reachable.has(edge.to)) {
                    queue.push(edge.to);
                }
            }
        }

        return reachable;
    }
}
