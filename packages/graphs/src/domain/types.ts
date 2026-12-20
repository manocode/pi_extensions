/**
 * Core types for graph-based orchestration.
 */

export type NodeId = string;

export type NodeType = 'subagent' | 'workflow' | 'condition' | 'output';

export type ConditionValue = string | number | boolean;

export interface SubAgentNodeConfig {
    subagent: {
        agentName: string;
        prompt: string;
    };
}

export interface WorkflowNodeConfig {
    workflow: {
        workflowName: string;
        input: string;
    };
}

export interface ConditionNodeConfig {
    condition: {
        expression: string;
    };
}

export interface OutputNodeConfig {
    output: {
        message: string;
    };
}

export type GraphNode =
    | { id: NodeId; type: 'subagent'; config: SubAgentNodeConfig }
    | { id: NodeId; type: 'workflow'; config: WorkflowNodeConfig }
    | { id: NodeId; type: 'condition'; config: ConditionNodeConfig }
    | { id: NodeId; type: 'output'; config: OutputNodeConfig };

export interface GraphEdge {
    from: NodeId;
    to: NodeId;
    label?: string;
    conditionValue?: ConditionValue;
}

export interface GraphDefinition {
    name: string;
    initialNode: NodeId;
    nodes: GraphNode[];
    edges: GraphEdge[];
}

export interface GraphContext {
    input: string;
    outputs: Record<NodeId, unknown>;
    iterationCount: number;
    currentNodeId: NodeId | null;
}

export interface GraphExecutionResult {
    result: string | null;
    outputs: Record<NodeId, unknown>;
}

export interface GraphUi {
    notify(message: string, level?: 'info' | 'warning' | 'error'): void | Promise<void>;
}
