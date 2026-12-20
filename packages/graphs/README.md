# @pi-extensions/graphs

A Pi extension for non-linear orchestration: agents, workflows, and branches wired into a graph, defined in YAML.

Workflows run steps in a fixed order. Graphs let the path depend on what came back — a condition node inspects an earlier node's output and edge labels pick the next node, with a hard iteration cap so a bad graph cannot spin forever.

## Install

Workspace-local:

```bash
npm install @pi-extensions/graphs -w @pi-extensions/<consumer>
```

Registered in `.pi/settings.json`:

```json
{ "extensions": ["../packages/graphs/dist/index.js"] }
```

The package also declares a `pi` field pointing at `./src/index.ts`.

## Defining a graph

A graph is a directory under `.pi/graphs/` containing `GRAPH.yaml`:

```text
.pi/graphs/triage/GRAPH.yaml
```

```yaml
name: triage
initialNode: attempt
description: Fix a failing test, escalating to a full workflow when needed.
nodes:
  - id: attempt
    type: agent
    config:
      agent:
        agentName: coder
        prompt: "Fix the failing test and reply PASS if it now passes, FAIL otherwise:\n\n{{input}}"
  - id: decide
    type: condition
    config:
      condition:
        expression: "PASS"
  - id: escalate
    type: workflow
    config:
      workflow:
        workflowName: idea-to-pr
        input: "Escalated after: {{outputs.attempt}}"
  - id: done
    type: output
    config:
      output:
        message: "Resolved: {{outputs.attempt}}"
edges:
  - { from: attempt, to: decide }
  - { from: decide, to: done, conditionValue: true }
  - { from: decide, to: escalate, conditionValue: false }
```

The bare `expression: "PASS"` above is the substring form — it is true when any string output produced so far contains `PASS`. Use the strict `attempt == PASS` form when the producing node's output is exactly known (for example a workflow node whose last step you control), because `==` compares the *entire* stringified output.

> No graph ships with this repository today — `.pi/graphs/` does not exist, so no `/graph:*` commands are registered. Add a directory to use the extension.

### Node types

| Type | `config` shape | Produces |
| --- | --- | --- |
| `agent` | `{ agent: { agentName, prompt } }` | The agent's response. |
| `workflow` | `{ workflow: { workflowName, input } }` | The workflow's final output. |
| `condition` | `{ condition: { expression } }` | A boolean. |
| `output` | `{ output: { message } }` | The interpolated message; ends execution. |

### Edges

- `{ from, to }` — followed only if it is the node's sole outgoing edge.
- `{ from, to, conditionValue }` — matched against the producing node's result (`boolean`, `string`, or `number`).
- If a node has conditioned edges and none match, execution falls back to the single unconditional edge. If there is no such edge, it **throws**.
- A node with **more than one unconditional outgoing edge** is rejected at traversal time with a message telling you to add `conditionValue`.

### Templates

| Reference | Resolves to |
| --- | --- |
| `{{input}}` | The graph input. |
| `{{outputs.<nodeId>}}` | A completed node's output. Unknown ids expand to `''`. |

Note the difference from workflows: graph interpolation is forgiving (`''` for unknown nodes), while workflow templates are strict. Use `{{outputs.x}}`, not `{{x}}`.

### Condition expressions

`{{…}}` templating does not apply to expressions. Supported forms, in order:

| Form | Semantics |
| --- | --- |
| `true` / `false` | Literal. |
| `<nodeId> == <value>` | `String(outputs[nodeId]) === value`, where value may be `"double"`, `'single'`, or bare-quoted. |
| `<nodeId> != <value>` | Negation of the above. |
| anything else | Substring test against **every** string output produced so far. |

The last form is a backward-compatibility fallback, not a general expression language — there is no `&&`, no arithmetic, and no evaluation of arbitrary code.

## Validation

`GraphLoader` rejects a graph when:

- the file is missing, or the YAML is not an object;
- `name` is absent or empty;
- `initialNode` is absent or empty, or does not exist in `nodes`;
- `nodes` is absent, empty, or not an array;
- `edges` is absent or not an array;
- a node lacks a non-empty string `id`, or two nodes share an id;
- a node's `type` is not one of `agent`, `workflow`, `condition`, `output`;
- a node's `config` is missing the fields its type requires;
- an edge lacks string `from` / `to`, or references an unknown node;
- **no `output` node is reachable** from `initialNode`.

## What the extension registers

| Kind | Name | Notes |
| --- | --- | --- |
| Tool | `graph_run` | Parameters `{ graphName, input }`. Returns the terminal result, or the full node output map when no output node ran. |
| Command | `/graph:<name>` | One per graph directory discovered at load. |
| Hook | `session_shutdown` | Disposes the shared `AgentService`. |

Progress is reported through `ui.notify` for every node transition and for workflow node sub-messages.

## Programmatic use

```ts
import { GraphEngine, GraphLoader } from '@pi-extensions/graphs';
import { DefaultTelemetryClient } from '@pi-extensions/observability';
import { TemplatePlanner } from '@pi-extensions/planning';
import { createAgentService } from '@pi-extensions/agents';
import { loadExtensionLayout } from '@pi-extensions/settings';
import { WorkflowEngine } from '@pi-extensions/workflows';

const root = process.cwd();
const layout = loadExtensionLayout({ cwd: root });
const agents = createAgentService({ cwd: root, layout });
const engine = new GraphEngine(
    new GraphLoader(layout.dirs('graphs')),
    agents,
    new WorkflowEngine({ cwd: root }, new DefaultTelemetryClient(), new TemplatePlanner()),
);

const result = await engine.execute('triage', 'flaky test in memory store');
result.result;   // terminal output message, or null
result.outputs;  // { [nodeId]: value }
await agents.dispose();
```

### `GraphEngine.execute(name, input, ui?)`

`ui` is any object with `notify(message, level?)`. Returned `GraphExecutionResult` carries `result` (the last output node's message, or `null`) plus every node's output keyed by node id.

Execution stops with an error when the loop exceeds 50 transitions (`MAX_ITERATIONS`), which is how cycles are contained.

## Tests

```bash
npx vitest run packages/graphs
```

19 tests across `graph-engine.test.ts` and `graph-loader.test.ts`, covering traversal, edge selection, condition evaluation, interpolation, and every validation rejection.

## Known gaps

- No example graph is committed; `apps/` and `.pi/graphs/` are both placeholders.
- Graph discovery for commands is a snapshot at load time.
- Condition expressions cannot combine clauses, and the substring fallback can match unintentionally.
- Cycles are bounded by the iteration cap, not detected statically.
- `GraphLoader` is synchronous (`readFileSync`/`existsSync`), unlike the async workflow loader. It takes the list of graph directories itself — `layout.dirs('graphs')` — and returns the first match, so the caller decides precedence.

## License

MIT.
