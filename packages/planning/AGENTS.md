# AGENTS.md — @pi-extensions/planning

Package-local working rules. The root [`AGENTS.md`](../../AGENTS.md) also applies.

## What this package is

The `Planner` contract and its template implementation. Three downstream packages (`subagents`, `workflows`, `graphs`) accept a `Planner` and default to `TemplatePlanner`, so this is a seam, not a feature.

## Layout

```text
src/
  domain/types.ts                    Plan, PlanStep, Planner
  infrastructure/template-planner.ts TemplatePlanner
  index.ts
tests/planner.test.ts
```

## Commands

```bash
npm run build -w @pi-extensions/planning
npx vitest run packages/planning
```

## Rules for changing this package

- **Never remove `TemplatePlanner` or change its default status.** `WorkflowEngine`, `PlanningSubAgent`, and `GraphEngine` construct with `new TemplatePlanner()` when no planner is supplied. Removing the default would break all three.
- **`createPlan` returns exactly three steps today.** `workflows/executeDynamic` reads `plan.steps[plan.steps.length - 1]` for the final output, so a zero-step plan throws there. Keep `createPlan` non-empty.
- **Keep `updatePlan` throwing on an unknown id.** Callers rely on the throw to detect a lost plan; returning a default would hide a bug.
- **`domain/types.ts` stays dependency-free.** No `randomUUID` import, no `Date` defaults — those belong to the implementation.
- **Do not add a model SDK here.** A model-driven planner belongs in a new implementation of `Planner`, constructed by the host. Adding `@earendil-works/pi-ai` to this package would leak it into every consumer.

## Adding a real planner

Create `src/infrastructure/<name>-planner.ts`, implement `Planner`, inject what it needs (model, telemetry) through the constructor, export it from `src/index.ts`, and add tests. Do not modify `TemplatePlanner` — it is the zero-dependency fallback.
