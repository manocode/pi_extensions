# AGENTS.md — @pi-extensions/tools

Package-local working rules. The root [`AGENTS.md`](../../AGENTS.md) also applies.

## What this package is

A name-keyed tool registry with two gates in front of execution: identity authorization and TypeBox schema validation. It depends on `@pi-extensions/identity` and `typebox`.

## Layout

```text
src/
  domain/types.ts                          Tool, ToolRegistry
  infrastructure/DefaultToolRegistry.ts    DefaultToolRegistry
  index.ts
tests/tool-registry.test.ts
```

## Commands

```bash
npm run build -w @pi-extensions/tools
npx vitest run packages/tools
```

## Rules for changing this package

- **Authorization runs before validation. Keep that order.** Reversing it would let an unauthorized caller learn the schema from the error message. This is asserted by tests in `tests/layered-architecture.test.ts` and `tests/tool-registry.test.ts`.
- **Use `Value.Check`, never `Value.Cast`.** Silent coercion would turn `{ a: '1' }` into a valid call. The test suite asserts rejection of type-mismatched arguments.
- **Keep `identity` optional.** Omitting it is the "trusted caller" path used by Pi tool handlers. Making it required would break every registration in `@pi-extensions/subagents` and `@pi-extensions/memory`.
- **Keep the accepted-role list explicit.** It reads `'*'`, `'admin'`, `'user'`, `'tool:execute'`, and `tool:<name>`. Widening it silently widens every consumer's authorization.
- **`domain/types.ts` may import only types** (`import type`), from `@pi-extensions/identity` and `typebox`. No runtime imports in the domain layer.
- **Do not add a `dispose()` or lifecycle.** Registry lifetime is the caller's business.

## Known inconsistency

The registry does its own role-name matching instead of asking an `IdentityManager`. That is a deliberate trade-off — the registry must work with a bare `Identity` and no manager — but it means the permission vocabulary lives in two places. If you unify them, do it by adding an **optional** `IdentityManager` to the registry constructor that takes precedence over the inline list, defaulting to today's behaviour, and keep the existing tests passing unmodified.

## Testing

`tests/tool-registry.test.ts` covers registration, retrieval, validation failure, and the authorization branches. When you add a branch to `executeTool`, add the corresponding case.
