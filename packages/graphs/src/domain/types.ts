/**
 * Core types for graph-based orchestration.
 */

export type NodeId = string;

export type NodeType = 'subagent' | 'workflow' | 'condition' | 'output';

export interface NodeConfig {
  subagent?: {
    agentName: string;
    prompt: string;
  };
  workflow?: {
    workflowName: string;
    input: string;
  };
  condition?: {
    expression: string;
  };
  output?: {
    message: string;
  };
}

export interface GraphNode {
  id: NodeId;
  type: NodeType;
  config: NodeConfig;
}

export interface GraphEdge {
  from: NodeId;
  to: NodeId;
  label?: string;
  conditionValue?: any;
}

export interface GraphDefinition {
  name: string;
  initialNode: NodeId;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface GraphContext {
  input: string;
  outputs: Record<NodeId, any>;
  iterationCount: number;
  currentNodeId: NodeId;
}
