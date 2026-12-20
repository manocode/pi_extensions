import type { SubAgentService } from '@pi-extensions/subagents';
import type { WorkflowEngine } from '@pi-extensions/workflows';
import type {
    GraphContext,
    GraphDefinition,
    GraphExecutionResult,
    GraphNode,
    GraphUi,
    NodeId,
} from '../domain/types.js';
import type { GraphLoader } from './graph-loader.js';

/**
 * Orchestrates the execution of a graph definition, traversing nodes and evaluating edges.
 */
export class GraphEngine {
    private readonly MAX_ITERATIONS = 50;

    constructor(
        private readonly loader: GraphLoader,
        private readonly subAgentService: SubAgentService,
        private readonly workflowEngine: WorkflowEngine,
    ) {}

    /**
     * Executes a graph by name with the given input and returns the terminal output plus all node outputs.
     */
    async execute(graphName: string, input: string, ui?: GraphUi): Promise<GraphExecutionResult> {
        const graph = await this.loader.loadGraph(graphName);

        const context: GraphContext = {
            input,
            outputs: {},
            iterationCount: 0,
            currentNodeId: graph.initialNode,
        };

        let terminalResult: string | null = null;

        while (context.currentNodeId !== null) {
            context.iterationCount++;
            if (context.iterationCount > this.MAX_ITERATIONS) {
                throw new Error(
                    `Maximum iterations reached (${this.MAX_ITERATIONS}). Possible infinite loop in graph: ${graphName}`,
                );
            }

            const node = graph.nodes.find((candidate) => candidate.id === context.currentNodeId);
            if (!node) {
                throw new Error(`Node '${context.currentNodeId}' not found in graph '${graphName}'.`);
            }

            await this.notify(ui, `Executing node: ${node.id} (${node.type})`);
            const nodeResult = await this.executeNode(node, context, ui);
            context.outputs[node.id] = nodeResult;

            if (node.type === 'output') {
                terminalResult = String(nodeResult);
            }

            context.currentNodeId = this.evaluateNextNode(node, nodeResult, graph);
        }

        return { result: terminalResult, outputs: context.outputs };
    }

    private async executeNode(node: GraphNode, context: GraphContext, ui?: GraphUi): Promise<unknown> {
        switch (node.type) {
            case 'subagent':
                return this.executeSubAgentNode(node, context);
            case 'workflow':
                return this.executeWorkflowNode(node, context, ui);
            case 'condition':
                return this.executeConditionNode(node, context);
            case 'output':
                return this.executeOutputNode(node, context, ui);
        }
    }

    private async executeSubAgentNode(
        node: Extract<GraphNode, { type: 'subagent' }>,
        context: GraphContext,
    ): Promise<string> {
        const { agentName, prompt } = node.config.subagent;
        return this.subAgentService.callSubAgent(agentName, this.interpolate(prompt, context));
    }

    private async executeWorkflowNode(
        node: Extract<GraphNode, { type: 'workflow' }>,
        context: GraphContext,
        ui?: GraphUi,
    ): Promise<string> {
        const { workflowName, input } = node.config.workflow;
        return this.workflowEngine.execute(workflowName, this.interpolate(input, context), (message) =>
            this.notify(ui, `[Workflow ${workflowName}] ${message}`),
        );
    }

    private async executeConditionNode(
        node: Extract<GraphNode, { type: 'condition' }>,
        context: GraphContext,
    ): Promise<boolean> {
        return this.evaluateExpression(node.config.condition.expression, context);
    }

    private async executeOutputNode(
        node: Extract<GraphNode, { type: 'output' }>,
        context: GraphContext,
        ui?: GraphUi,
    ): Promise<string> {
        const message = this.interpolate(node.config.output.message, context);
        await this.notify(ui, message);
        return message;
    }

    private evaluateNextNode(node: GraphNode, nodeResult: unknown, graph: GraphDefinition): NodeId | null {
        if (node.type === 'output') {
            return null;
        }

        const edges = graph.edges.filter((edge) => edge.from === node.id);
        if (edges.length === 0) {
            return null;
        }

        const conditionedEdges = edges.filter((edge) => edge.conditionValue !== undefined);
        if (conditionedEdges.length > 0) {
            const matchingEdge = conditionedEdges.find((edge) => edge.conditionValue === nodeResult);
            if (matchingEdge) {
                return matchingEdge.to;
            }

            const defaultEdge = edges.find((edge) => edge.conditionValue === undefined);
            if (defaultEdge) {
                return defaultEdge.to;
            }

            throw new Error(
                `No edge from node '${node.id}' matches result '${String(nodeResult)}' and no default edge exists.`,
            );
        }

        if (edges.length > 1) {
            throw new Error(
                `Node '${node.id}' has ${edges.length} unconditional outgoing edges. Add conditionValue to disambiguate.`,
            );
        }

        return edges[0].to;
    }

    private evaluateExpression(expression: string, context: GraphContext): boolean {
        const trimmed = expression.trim();
        if (trimmed === 'true') return true;
        if (trimmed === 'false') return false;

        // Safe, limited comparison form: "nodeId == value" or "nodeId != value".
        const comparison = trimmed.match(/^([A-Za-z0-9_-]+)\s*(==|!=)\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))$/);
        if (comparison) {
            const [, nodeId, operator, doubleQuoted, singleQuoted, bare] = comparison;
            const expected = doubleQuoted ?? singleQuoted ?? bare;
            const actual = context.outputs[nodeId];
            const equal = String(actual) === expected;
            return operator === '==' ? equal : !equal;
        }

        // Backward-compatible substring check against previous string outputs.
        return Object.values(context.outputs).some((value) => typeof value === 'string' && value.includes(trimmed));
    }

    private interpolate(template: string, context: GraphContext): string {
        return template
            .replace(/{{\s*input\s*}}/g, context.input)
            .replace(/{{\s*outputs\.([A-Za-z0-9_-]+)\s*}}/g, (_match, nodeId: string) => {
                const value = context.outputs[nodeId];
                return value === undefined ? '' : String(value);
            });
    }

    private async notify(ui: GraphUi | undefined, message: string): Promise<void> {
        if (ui) {
            await ui.notify(message, 'info');
        }
    }
}
