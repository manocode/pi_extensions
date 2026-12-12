# Design Specification: `graphs` Package

## 1. Overview
The `graphs` package is a `pi-mono` extension that enables an agent to operate as a **Graph Engineer**. While the `workflows` package provides linear (or simple parallel) orchestration, the `graphs` package allows for the definition and execution of complex, non-linear task graphs.

A graph consists of nodes (representing tasks) and edges (representing the flow of control). Nodes can be specialized sub-agents, existing workflows, or decision points that route execution based on the current state.

## 2. Proposed Changes

### 2.1 New Package: `packages/graphs`
A new TypeScript package will be created with the following structure:
- `src/domain/types.ts`: Definition of the graph schema and execution state.
- `src/application/graph-engine.ts`: The orchestrator responsible for traversing the graph and executing nodes.
- `src/index.ts`: Integration point for registering Pi commands and tools.

### 2.2 Graph Definition (`GRAPH.yaml`)
Graphs are stored in `.pi/graphs/{graph-name}/GRAPH.yaml`.

**Schema Proposal:**
```yaml
name: GraphName
description: Description of the graph's purpose.
initialNode: start-node
nodes:
  node-id:
    type: subagent | workflow | condition | output
    agent: "agent-name" # Required for type: subagent
    workflow: "workflow-name" # Required for type: workflow
    prompt: "Prompt with {{templates}}"
    condition: "expression" # Required for type: condition
edges:
  - from: node-a
    to: node-b
    condition: "expression" # Optional: edge is only followed if condition is true
```

### 2.3 Core Components

#### GraphEngine
The `GraphEngine` manages the lifecycle of a graph execution:
1. **Loading**: Parses the `GRAPH.yaml` file.
2. **Context Management**: Maintains a `GraphContext` that stores the initial input and the outputs of every node executed.
3. **Traversal**: 
   - Starts at `initialNode`.
   - Executes the current node based on its type.
   - Evaluates outgoing edges to determine the next node.
   - Supports cycle detection and a maximum iteration limit to prevent infinite loops.
4. **Node Execution**:
   - `subagent`: Delegates to `@pi-extensions/subagents`.
   - `workflow`: Delegates to `@pi-extensions/workflows`.
   - `condition`: Evaluates a boolean expression against the context.
   - `output`: Returns the final result.

### 2.4 Integration with Pi
- **Commands**: Registers `/graph:{name}` commands for every discovered graph in `.pi/graphs/`.
- **Tools**: Registers a `graph_run` tool for agent-driven execution.
- **UI**: Uses `ctx.ui` to provide real-time feedback on which node is currently executing.

## 3. API Contracts

### 3.1 Domain Types
```typescript
export interface GraphDefinition {
  name: string;
  description: string;
  initialNode: string;
  nodes: Record<string, GraphNode>;
  edges: GraphEdge[];
}

export interface GraphNode {
  type: 'subagent' | 'workflow' | 'condition' | 'output';
  agent?: string;
  workflow?: string;
  prompt?: string;
  condition?: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  condition?: string;
}

export interface GraphContext {
  input: string;
  outputs: Record<string, any>;
  iterationCount: number;
}
```

### 3.2 GraphEngine Interface
```typescript
export class GraphEngine {
  constructor(private ctx: any, private telemetry: TelemetryClient);

  async loadGraph(graphName: string): Promise<GraphDefinition>;
  
  async execute(
    graphName: string, 
    input: string, 
    onUpdate?: (msg: string) => void,
    onProgress?: (nodeId: string) => void
  ): Promise<string>;
}
```

## 4. Impact Analysis

### 4.1 Dependencies
- **New Dependency**: `@pi-extensions/subagents` (for executing sub-agent nodes).
- **New Dependency**: `@pi-extensions/workflows` (for executing workflow nodes).
- **New Dependency**: `js-yaml` (for parsing graph definitions).

### 4.2 Architectural Impact
- **Complexity**: Increases the capability of the agent to handle iterative and conditional processes.
- **Consistency**: Follows the pattern established by the `workflows` package, ensuring a familiar developer experience.
- **Breaking Changes**: No breaking changes to existing packages.

### 4.3 Performance & Risks
- **Infinite Loops**: Risk of circular dependencies in the graph. Mitigation: Implement a `MAX_ITERATIONS` limit (e.g., 20).
- **State Management**: Large outputs in the `GraphContext` could increase memory usage. Mitigation: Allow nodes to specify which parts of the context they require.
