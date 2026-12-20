# @pi-extensions/planning

The `Planner` contract plus a template implementation that turns a goal into a fixed three-step plan.

Used by `@pi-extensions/subagents` (`PlanningSubAgent`), `@pi-extensions/workflows` (`executeDynamic`), and `@pi-extensions/graphs`. No external dependencies.

> **Status:** `TemplatePlanner` is a placeholder. It performs no model-driven decomposition — every plan is the same three steps with the goal spliced into the descriptions.

## Install

Workspace-local only:

```bash
npm install @pi-extensions/planning -w @pi-extensions/<consumer>
```

## Usage

```ts
import { TemplatePlanner } from '@pi-extensions/planning';

const planner = new TemplatePlanner();
const plan = await planner.createPlan('Ship the memory extension');

plan.goal;            // 'Ship the memory extension'
plan.steps.length;    // 3
plan.steps[0].description;  // 'Analyze goal: Ship the memory extension'
plan.steps[0].status;       // 'pending'

const updated = await planner.updatePlan(plan.id, { goal: 'Ship it faster' });
```

## API

### `Plan` / `PlanStep`

```ts
interface Plan {
    readonly id: string;
    readonly goal: string;
    readonly steps: PlanStep[];
}

interface PlanStep {
    readonly id: string;
    readonly description: string;
    readonly status: 'pending' | 'in-progress' | 'completed' | 'failed';
    readonly input?: unknown;
    readonly output?: unknown;
    readonly startTime?: Date;
    readonly endTime?: Date;
    readonly error?: string;
}
```

`Plan` and `PlanStep` use `readonly` fields, but `steps` is a mutable array and `updatePlan` replaces the stored object rather than mutating it.

### `Planner`

| Member | Behaviour |
| --- | --- |
| `createPlan(goal)` | Returns a plan with `randomUUID` ids and three `pending` steps: *Analyze goal*, *Execute primary action*, *Verify result*. Stored in an in-memory map keyed by plan id. |
| `updatePlan(planId, updates)` | Shallow-merges `updates` over the stored plan. **Throws** `Plan with id <id> not found.` for an unknown id. |

### `TemplatePlanner`

The only implementation. Its step descriptions are cosmetic — callers drive execution from `step.description`, so a richer planner can be dropped in without changing call sites.

## Design notes

- **`Planner` is the seam.** `WorkflowEngine` and `PlanningSubAgent` accept a `Planner` in the constructor and default to `TemplatePlanner`. To plug in a model-driven planner, implement `createPlan` / `updatePlan` and pass it at construction — no call-site changes.
- **Plans live in memory.** `updatePlan` on a plan created before a restart fails. Durable plans are out of scope.
- **`updatePlan` is a shallow merge.** `{ steps: [...] }` replaces the whole array. It does not merge per-step.

## Tests

```bash
npx vitest run packages/planning
```

3 tests in `tests/planner.test.ts`.

## Known gaps

- No model-driven planning, no plan re-planning, no dependency edges between steps.
- `updatePlan` does not validate that incoming `steps` match the step schema in `domain/types.ts`.
- Plans are never evicted from the in-memory map.

## License

MIT.
