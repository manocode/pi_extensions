# AGENTS.md — @pi-extensions/workflows

Package-local working rules. The root [`AGENTS.md`](../../AGENTS.md) also applies.

## What this package is

The workflow engine plus its Pi extension surface. It is both consumed as a library (`WorkflowEngine` is constructed by `@pi-extensions/graphs` for its `workflow` nodes) and loaded as an extension.

It depends on `@pi-extensions/{observability,agents,planning,evaluation}`, `@earendil-works/pi-coding-agent`, `js-yaml`, and `typebox`. It sits below `graphs` in the build graph and **must never import `@pi-extensions/graphs`**.

## Layout

```text
src/
  domain/types.ts                    WorkflowDefinition, WorkflowStep, WorkflowContext, WorkflowResult,
                                     WorkflowProgress, StepStatus, WorkflowStepState, WorkflowTUIState
  application/workflow-engine.ts     WorkflowEngine (load, execute, executeDynamic, parallelism)
  application/workflow-tester.ts     WorkflowTester (single case + dataset)
  index.ts                           extension entrypoint; exports WorkflowEngine, WorkflowTester
tests/
  workflow-engine.test.ts
  workflow-loader.test.ts
  workflow-integration.test.ts
```

## Commands

```bash
npm run build -w @pi-extensions/workflows
npx vitest run packages/workflows
```

## Invariants — do not regress these

1. **`MAX_PARALLEL_AGENTS = 4` and the `mapWithConcurrency` helper.** The helper allocates results by index, aborts remaining work on the first error, and rethrows that error. Do not replace it with `Promise.all` over unbounded input.
2. **Template failures throw.** `resolveTemplate` throws with the list of available output keys. The `{{<step>}}` and `{{<step>.output}}` forms must both keep working — graph authors and existing workflows use both.
3. **Validation lives in `validateWorkflow` and is `asserts`-typed.** Duplicate ids are checked across parallel sub-steps too. New validation belongs there, not scattered through `execute`.
4. **A run must always dispose its `AgentService`.** Every path through `execute` and `executeDynamic` creates a service in `try` and disposes it in `finally`. Leaked services leak prune timers and session slots.
5. **`onProgress` state is the TUI contract.** Every step transition (`Pending` → `Running` → `Completed`/`Failed`) writes to `WorkflowTUIState` and calls `onProgress`. The progress widget in `src/index.ts` derives its bar from it, and failures render as `Failed` before the error propagates.
6. **The progress widget is always cleared.** Both the success and the error branch of `/workflow:<name>` and `workflow_run` call `ctx.ui.setWidget('workflow-progress', undefined)`. A missed clear leaves a stale bar on screen.
7. **Names are validated before touching the filesystem.** `assertResourceName(name, 'workflow')` then `resolveWithin(workflowsDir, name, 'WORKFLOW.yaml')` for each directory of the layout, highest precedence first. A missing workflow throws with every searched directory — do not swallow it into a generic ENOENT.

## Rules

- **Keep the engine framework-free.** `WorkflowEngine` takes `{ cwd? }` and a `TelemetryClient`; it must not import `ExtensionAPI`, `defineTool`, or anything TUI. All Pi wiring belongs in `src/index.ts`.
- **Steps execute sequentially; only their sub-steps fan out.** Do not add implicit parallelism between top-level steps — later steps read earlier outputs.
- **Outputs are keyed by step id.** Changing that key scheme breaks `resolveTemplate` and every existing `WORKFLOW.yaml`.
- **Do not re-export domain types casually from `index.ts`.** Currently only `WorkflowEngine` and `WorkflowTester` are exported. Adding types is additive and safe; removing or renaming exports is not.
- **`executeDynamic` is plan-driven.** It calls `planner.createPlan` and runs one agent call per step, ignoring `_context`. If you make dynamic steps able to reference prior outputs, update its tests rather than leaving the parameter unused.

## Gotchas

- **Command registration is a snapshot.** `src/index.ts` reads every `layout.dirs('workflows')` once at load and dedupes by name. Adding a workflow mid-session registers nothing until restart; `workflow_run` still works. Do not "fix" this with a watcher without discussing it — reload semantics during a session are unresolved.
- **`ctx.ui.setWidget` and `pi.sendMessage` are the host contract.** Both are exercised only through manual smoke tests; there is no unit coverage. Change them carefully.
- **Error messages are surfaced verbatim** to the user via `notify` / tool content. Keep them actionable and do not include raw input text.

## Testing

Vitest, importing from `../src/...`. `workflow-engine.test.ts` covers execution and templating, `workflow-loader.test.ts` covers validation, and `workflow-integration.test.ts` wires a real engine against mocked agents. When you add a validation rule, add the rejection case to the loader test — those tests are the only guard on `WORKFLOW.yaml` shape.
