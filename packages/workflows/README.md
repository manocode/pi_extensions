# @pi-extensions/workflows

A Pi extension that runs multi-step agent workflows defined in YAML, delegating each step to an agent.

A workflow is an ordered list of steps; a step names an agent and a prompt, or fans out into parallel sub-steps. Each step's output becomes available to later steps through `{{…}}` template references, so a design → plan → implement → test → review pipeline is a single file.

## Install

Workspace-local:

```bash
npm install @pi-extensions/workflows -w @pi-extensions/<consumer>
```

Registered in `.pi/settings.json`:

```json
{ "extensions": ["../packages/workflows/dist/index.js"] }
```

The package also declares a `pi` field pointing at `./src/index.ts`.

## Defining a workflow

A workflow is a directory under `.pi/workflows/` containing `WORKFLOW.yaml`:

```text
.pi/workflows/idea-to-pr/WORKFLOW.yaml
```

```yaml
name: idea-to-pr
description: Turns a feature idea into a reviewed pull request.
steps:
  - id: design
    agent: architect
    prompt: "Write a technical spec for:\n\n{{input}}"
  - id: implement
    agent: coder
    prompt: "Implement the spec at {{design}}."
  - id: verify
    parallel:
      - id: test
        agent: tester
        prompt: "Test the change described in {{implement}}."
      - id: review
        agent: reviewer
        prompt: "Review the change described in {{implement}}."
```

### Step fields

| Field | Required | Purpose |
| --- | --- | --- |
| `id` | yes | Unique across the workflow, including sub-step ids. |
| `agent` | for plain steps | Agent name resolved by `@pi-extensions/agents`. |
| `prompt` | for plain steps | Template with `{{…}}` references. |
| `parallel` | alternative | Non-empty array of sub-steps, each with `id`, `agent`, `prompt`. |

### Templates

| Reference | Resolves to |
| --- | --- |
| `{{input}}` | The workflow input string. |
| `{{<stepId>}}` | That step's output. |
| `{{<stepId>.output}}` | Same, with the trailing `.output` stripped. |

An unknown reference **throws** with the list of outputs produced so far — it never silently expands to an empty string.

## What the extension registers

| Kind | Name | Notes |
| --- | --- | --- |
| Tool | `workflow_run` | Parameters `{ workflowName, input }`. Streams progress through `onUpdate`. |
| Command | `/workflow:<name>` | One per workflow discovered **at extension load time**. |
| Command | `/workflows` | Lists available workflows. |
| Widget | `workflow-progress` | A `█░` progress bar rendered from `WorkflowTUIState`; cleared on success and on failure. |
| Message type | `workflow` | Completed runs are posted as a `workflow` custom message. |

Workflows added after the extension loads are not discovered until Pi restarts. `workflow_run` is unaffected — it loads by name on every call.

## Programmatic use

```ts
import { DefaultTelemetryClient } from '@pi-extensions/observability';
import { WorkflowEngine } from '@pi-extensions/workflows';

const engine = new WorkflowEngine({ cwd: process.cwd() }, new DefaultTelemetryClient());

const result = await engine.execute(
    'idea-to-pr',
    'Add a connector for the payments API',
    (message) => console.log(message),          // onUpdate
    (state) => renderProgressBar(state),        // onProgress
);
```

### `WorkflowEngine`

| Method | Behaviour |
| --- | --- |
| `loadWorkflow(name)` | Validates the name, then reads `<dir>/<name>/WORKFLOW.yaml` from the first directory of the layout that has it (project first, then `~/.pi/extensions/workflows` in `Global` mode), and validates it. |
| `execute(name, input, onUpdate?, onProgress?)` | Runs every top-level step in order and returns the **last top-level step's** output. Returns the fallback string `Workflow completed with no output.` when that step produced nothing. |
| `executeDynamic(goal, agentType, onUpdate?)` | Uses the injected `Planner` to derive steps, then runs one agent call per step. Throws if the plan has no steps. |

Parallel sub-steps run with a concurrency cap of 4 and store their outputs under `<stepId>.<subStepId>`. A failure in any step marks `overallStatus` as `Failed`, records the error on that step's `WorkflowTUIState`, and rethrows.

Each run creates and disposes its own `AgentService`.

### `WorkflowTester`

```ts
import { WorkflowTester } from '@pi-extensions/workflows';

const tester = new WorkflowTester(engine);            // ExactMatchEvaluator by default
await tester.testWorkflow('idea-to-pr', 'input', 'expected output');

await tester.runDataset('./dataset.json', 'idea-to-pr');
// dataset.json: { "testCases": [ { "input": "…", "expected": "…" } ] }
```

`runDataset` returns `{ total, passed, results }`. A dataset without a `testCases` array, or a test case without a string `input`, throws.

## Validation

`loadWorkflow` rejects: a missing or empty `name`, an empty or absent `steps` array, a step without a string `id`, duplicate step ids (including across parallel sub-steps), an empty `parallel` array, and a plain step missing `agent` or `prompt`.

## Tests

```bash
npx vitest run packages/workflows
```

15 tests across `workflow-engine.test.ts`, `workflow-loader.test.ts`, and `workflow-integration.test.ts`.

## Known gaps

- Only `WorkflowEngine` and `WorkflowTester` are exported from `src/index.ts`. The domain types (`WorkflowDefinition`, `WorkflowTUIState`, …) are **not** re-exported, so hosts that want to render progress must redeclare shapes or import from `domain/types.js` by path.
- Output of a parallel fan-out is only reachable as `<stepId>.<subStepId>`; the parent step's own output is not populated.
- Workflow discovery for commands happens once at load. There is no watcher.
- `executeDynamic` ignores its `_context` parameter when executing steps, so dynamic steps cannot reference earlier outputs.
- No retry, no per-step timeout, no rollback on failure.

## License

MIT.
