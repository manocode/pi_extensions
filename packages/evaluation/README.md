# @pi-extensions/evaluation

The `Evaluator` contract and a reference implementation for scoring agent output against an expected result.

Used by `@pi-extensions/workflows` (`WorkflowTester`) and available to any host that wants to assert on model output. No external dependencies.

> **Status:** the contract is stable; the shipped implementation is deliberately minimal. This package currently has **no tests**.

## Install

Workspace-local only:

```bash
npm install @pi-extensions/evaluation -w @pi-extensions/<consumer>
```

## Usage

```ts
import { ExactMatchEvaluator } from '@pi-extensions/evaluation';

const evaluator = new ExactMatchEvaluator();
const result = await evaluator.evaluate({ answer: 42 }, { answer: 42 });

result.passed;            // true
result.score;             // 1.0
result.metrics.similarity // 1.0
result.feedback;          // 'Output matches expected result.'
```

Mismatches score `0.0` and return `'Output deviates from expected result.'`.

## API

### `Evaluator`

```ts
interface Evaluator {
    evaluate(output: unknown, expected: unknown, input?: unknown): Promise<EvaluationResult>;
}
```

`input` is provided so that evaluators which care about the prompt (LLM judges, rubric graders) can use it. `ExactMatchEvaluator` ignores it.

### `EvaluationResult`

```ts
interface EvaluationResult {
    readonly score: number;                  // 0..1
    readonly feedback: string;
    readonly passed: boolean;
    readonly metrics: Record<string, number>;
}
```

`passed` is the authoritative boolean; `score` and `metrics` are supporting signal for reporting.

### `ExactMatchEvaluator`

Compares `JSON.stringify(output) === JSON.stringify(expected)`.

Consequences worth knowing before you rely on it:

- Key order matters. `{a: 1, b: 2}` and `{b: 2, a: 1}` evaluate as different.
- `undefined` properties are dropped by `JSON.stringify`, so they compare equal to absent properties.
- `NaN` and `Infinity` both stringify to `null`.
- Values that throw on `JSON.stringify` (cycles, `BigInt`) propagate the error.

## Design notes

- **`evaluate` is async even for pure comparison.** Every realistic evaluator calls a model or a subprocess, and a sync signature would force a breaking change later.
- **`metrics` is open-ended.** Add keys rather than adding fields to `EvaluationResult`; existing consumers spread the object and forward it.
- **Score is not a percentage.** It is a `0..1` float by contract, documented in `domain/types.ts`.

## Tests

None yet. `npx vitest run packages/evaluation` collects nothing. Adding coverage for `ExactMatchEvaluator` — including the key-order and cycle cases above — is an open task.

## Related

- `@pi-extensions/workflows` — `WorkflowTester` uses `ExactMatchEvaluator` as its default when diffing workflow output against a dataset.

## License

MIT.
