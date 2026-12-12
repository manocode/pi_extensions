import { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { GraphDefinition, GraphContext, NodeId } from '../domain/types.js';
import { GraphLoader } from './graph-loader.js';
import { SubAgentService } from '../../subagents/src/application/sub-agent-service.js';
import { WorkflowEngine } from '../../workflows/src/application/workflow-engine.js';

/**
 * Orchestrates the execution of a graph definition, traversing nodes and evaluating edges.
 */
export class GraphEngine {
  private readonly MAX_ITERATIONS = 50;

  constructor(
    private pi: ExtensionAPI,
    private loader: GraphLoader,
    private subAgentService: SubAgentService,
    private workflowEngine: WorkflowEngine
  ) {}

  /**
   * Executes a graph by name with the given input.
   */
  async execute(graphName: string, input: string): Promise<any> {
    const graph = await this.loader.loadGraph(graphName);
    
    const context: GraphContext = {
      input,
      outputs: {},
      iterationCount: 0,
      currentNodeId: graph.initialNode,
    };

    while (context.currentNodeId) {
      context.iterationCount++;
      if (context.iterationCount > this.MAX_ITERATIONS) {
        throw new Error(`Maximum iterations reached (${this.MAX_ITERATIONS}). Possible infinite loop in graph: ${graphName}`);
      }

      const node = graph.nodes.find(n => n.id === context.currentNodeId);
      if (!node) {
        throw new Error(`Node ${context.currentNodeId} not found in graph ${graphName}`);
      }

      // Notify UI about current node execution
      await this.pi.ui.notify(`Executing node: ${node.id} (${node.type})`);

      const result = await this.executeNode(node, context);
      
      // Store output if not a condition node
      if (node.type !== 'condition') {
        context.outputs[node.id] = result;
      }

      // Determine next node
      context.currentNodeId = this.evaluateNextNode(node, result, graph, context);
    }

    return context.outputs;
  }

  private async executeNode(node: any, context: GraphContext): Promise<any> {
    switch (node.type) {
      case 'subagent':
        return this.executeSubAgentNode(node, context);
      case 'workflow':
        return this.executeWorkflowNode(node, context);
      case 'condition':
        return this.executeConditionNode(node, context);
      case 'output':
        return this.executeOutputNode(node, context);
      default:
        throw new Error(`Unknown node type: ${node.type}`);
    }
  }

  private async executeSubAgentNode(node: any, context: GraphContext): Promise<any> {
    const { agentName, prompt } = node.config.subagent;
    const agent = await this.subAgentService.getSubAgent(agentName);
    if (!agent) {
      throw new Error(`Sub-agent ${agentName} not found.`);
    }
    
    const promptText = prompt.replace(/{{input}}/g, context.input);
    return this.subAgentService.executeSubAgent(agent, promptText);
  }

  private async executeWorkflowNode(node: any, context: GraphContext): Promise<any> {
    const { workflowName, input } = node.config.workflow;
    const inputText = input.replace(/{{input}}/g, context.input);
    return this.workflowEngine.execute(workflowName, inputText, (msg) => {
      this.pi.ui.notify(`[Workflow ${workflowName}] ${msg}`);
    });
  }

  private async executeConditionNode(node: any, context: GraphContext): Promise<boolean> {
    const { expression } = node.config.condition;
    return this.evaluateExpression(expression, context);
  }

  private async executeOutputNode(node: any, context: GraphContext): Promise<any> {
    const { message } = node.config.output;
    await this.pi.ui.notify(message.replace(/{{input}}/g, context.input));
    return null; // Signal termination
  }

  private evaluateNextNode(node: any, nodeResult: any, graph: GraphDefinition, context: GraphContext): NodeId | null {
    if (node.type === 'output') {
      return null;
    }

    const edges = graph.edges.filter(e => e.from === node.id);
    
    if (node.type === 'condition') {
      const nextEdge = edges.find(e => e.conditionValue === nodeResult);
      return nextEdge ? nextEdge.to : null;
    }

    return edges.length > 0 ? edges[0].to : null;
  }

  private evaluateExpression(expression: string, context: GraphContext): boolean {
    if (expression === 'true') return true;
    if (expression === 'false') return false;
    
    return Object.values(context.outputs).some(val => 
      typeof val === 'string' && val.includes(expression)
    );
  }
}
