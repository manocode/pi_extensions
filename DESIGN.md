# Design Specification: `graphs` Package

> **Status:** Implemented. This document describes the schema and behavior currently enforced by `packages/graphs`. See `README.md` for setup and `docs/CODE_REVIEW_AND_REMEDIATION.md` for remaining work.

## 1. Overview

The `graphs` package lets a project define a directed task graph in `.pi/graphs/{graph-name}/GRAPH.yaml`. Nodes can run a specialized sub-agent, invoke a workflow, evaluate a limited condition, or emit a terminal output.

Graphs are validated before execution. Traversal is explicit: a node runs, its result is stored in the context, and outgoing edges determine the next node.

## 2. Graph Definition

Graphs live in `.pi/graphs/{graph-name}/GRAPH.yaml`. The graph name must match `^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$`.

```yaml
name: "Test DAG"
initialNode: "start"
nodes:
  - id: "start"
    type: "subagent"
    config:
      subagent:
        agentName: "coder"
        prompt: "Analyze this input: {{input}}"
  - id: "process"
    type: "workflow"
    config:
      workflow:
        workflowName: "idea-to-pr"
        input: "Processed: {{input}}"
  - id: "end"
    type: "output"
    config:
      output:
        message: "Finished for {{input}}"
edges:
  - from: "start"
    to: "process"
  - from: "process"
    to: "end"
```

### 2.1 Node Types

| Type | Required `config` | Result stored in context |
| :--- | :--- | :--- |
| `subagent` | `subagent.agentName`, `subagent.prompt` | The sub-agent's final text. |
| `workflow` | `workflow.workflowName`, `workflow.input` | The workflow's final text. |
| `condition` | `condition.expression` | A boolean. |
| `output` | `output.message` | The interpolated terminal message. |

### 2.2 Edges

Edges are declared as an array:

```yaml
edges:
  - from: "check"
    to: "end"
    conditionValue: true
  - from: "check"
    to: "start"
    conditionValue: false
```

`conditionValue` is matched against the source node's result using strict equality. For nodes with one unconditional edge, the edge is always followed. Multiple unconditional outgoing edges are rejected at runtime because the next node would be ambiguous. An output node always terminates the graph.

### 2.3 Conditions

Condition nodes support:

- `true` / `false`
- `nodeId == "value"` / `nodeId == 'value'` / `nodeId == value`
- `nodeId != "value"` and the same variants
- A backward-compatible substring search across existing string outputs

There is no `eval`. New graphs should use the comparison form.

### 2.4 Template Interpolation

- `{{input}}` inserts the graph input.
- `{{outputs.nodeId}}` inserts a previously stored node output.

Missing output references interpolate to an empty string. Use conditions if a value must be present before continuing.

## 3. Domain Types

```typescript
export type NodeId = string;
export type ConditionValue = string | number | boolean;

export type GraphNode =
  | { id: NodeId; type: "subagent"; config: { subagent: { agentName: string; prompt: string } } }
  | { id: NodeId; type: "workflow"; config: { workflow: { workflowName: string; input: string } } }
  | { id: NodeId; type: "condition"; config: { condition: { expression: string } } }
  | { id: NodeId; type: "output"; config: { output: { message: string } } };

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
```

## 4. Validation Rules

`GraphLoader` rejects a graph when:

- The graph name is invalid or the YAML is not an object.
- `name` is missing or empty.
- `initialNode` is missing or does not reference a node.
- `nodes` is empty or contains duplicate IDs.
- A node has an unknown type or missing required `config`.
- An edge references an unknown node.
- No output node is reachable from `initialNode`.
- The graph path escapes `.pi/graphs`.

## 5. Execution

`GraphEngine.execute(graphName, input, ui?)`:

1. Loads and validates the graph.
2. Executes nodes until an output node or a node with no outgoing edges is reached.
3. Stores every node result in `GraphContext.outputs`.
4. Throws after `MAX_ITERATIONS = 50` to stop runaway cycles.
5. Returns `{ result, outputs }`, where `result` is the terminal output message or `null`.

Commands and the `graph_run` tool use `ctx.ui` for progress notifications. The engine itself only depends on the small `GraphUi` port.

## 6. Integration

- Commands: `/graph:{name}` for every graph directory discovered at extension load.
- Tool: `graph_run` with `graphName` and `input`.
- UI: `ctx.ui.notify` for node progress and errors.

## 7. Risks

- **Infinite loops:** bounded by `MAX_ITERATIONS`; the error reports the graph name.
- **Ambiguous edges:** multiple unconditional edges are rejected instead of silently picking the first.
- **Large outputs:** every node result stays in memory for the lifetime of the run.
- **Condition language:** intentionally small; complex routing belongs in a workflow or sub-agent.
