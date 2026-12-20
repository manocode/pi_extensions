# AGENTS.md — @pi-extensions/evaluation

Package-local working rules. The root [`AGENTS.md`](../../AGENTS.md) also applies.

## What this package is

The `Evaluator` contract plus one trivial implementation. It has no dependencies and is consumed by `@pi-extensions/workflows`.

**This package has no tests.** If you change behaviour here, adding `tests/exact-match-evaluator.test.ts` is part of the change, not a follow-up.

## Layout

```text
src/
  domain/types.ts                         EvaluationResult, Evaluator
  application/exact-match-evaluator.ts    ExactMatchEvaluator
  index.ts
tests/                                    (empty)
```

Note the export order in `src/index.ts`: `application/` before `domain/`. It is inconsistent with sibling packages but harmless — do not "fix" it as a drive-by, since it is a public-surface change in spirit only if you also reorder exports elsewhere.

## Commands

```bash
npm run build -w @pi-extensions/evaluation
npx vitest run packages/evaluation     # collects nothing today
```

## Rules for changing this package

- **Keep `evaluate` async.** Sync signatures would force a breaking change the moment a model-backed evaluator lands.
- **Extend `metrics`, do not extend `EvaluationResult`.** Consumers forward the whole object; new keys are additive, new required fields are breaking.
- **`score` is a `0..1` float.** Never return percentages or raw counts there.
- **Do not add a model SDK dependency here without a decision record.** The moment this package imports `@earendil-works/pi-ai`, every consumer inherits it.
- **`ExactMatchEvaluator` must not silently improve.** Its documentation promises `JSON.stringify` equality including key-order sensitivity. If you switch to a deep-equal, update the README's "Consequences" list in the same commit.

## When adding a new evaluator

1. Put it in `src/application/` (or `src/infrastructure/` if it talks to an external service).
2. Accept dependencies via the constructor, defaulting to nothing.
3. Export it from `src/index.ts`.
4. Add a test file covering pass, fail, and the edge cases the README claims.
