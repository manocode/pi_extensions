# @pi-extensions/tools

A tool registry with TypeBox argument validation and role-based gating.

`Tool` describes what an agent can call; `ToolRegistry` stores tools and executes them only after checking authorization and validating arguments. Depends on `@pi-extensions/identity` for the `Identity` type and on `typebox` for schema validation.

## Install

Workspace-local only:

```bash
npm install @pi-extensions/tools -w @pi-extensions/<consumer>
```

## Usage

```ts
import { DefaultToolRegistry, type Tool } from '@pi-extensions/tools';
import { Type } from 'typebox';

const sum: Tool<{ a: number; b: number }, number> = {
    name: 'sum',
    description: 'Adds two numbers',
    inputSchema: Type.Object({ a: Type.Number(), b: Type.Number() }),
    execute: async ({ a, b }) => a + b,
};

const registry = new DefaultToolRegistry();
registry.register(sum);

await registry.executeTool('sum', { a: 1, b: 2 });          // 3
await registry.executeTool('sum', { a: '1', b: 2 });         // throws: invalid arguments
await registry.executeTool('sum', { a: 1, b: 2 }, identity);  // authorized execution
```

## API

### `Tool`

```ts
interface Tool<TInput = unknown, TOutput = unknown> {
    readonly name: string;
    readonly description: string;
    readonly inputSchema: TSchema;
    execute(input: TInput): Promise<TOutput>;
}
```

`inputSchema` is a TypeBox `TSchema`, so the same object can be handed to a Pi `defineTool` parameters slot without translation.

### `ToolRegistry`

| Member | Behaviour |
| --- | --- |
| `register(tool)` | Inserts by `tool.name`, replacing any existing tool of that name. |
| `getTool(name)` | Returns the tool or `undefined`. |
| `listTools()` | Returns a fresh array. |
| `executeTool(name, args, identity?)` | Lookup → authorization (only when `identity` is given) → `Value.Check` validation → `tool.execute(args)`. |

Failure messages:

- Unknown tool: `Tool '<name>' not found in registry.`
- Unauthorized: `Identity '<id>' is not authorized to execute tool '<name>'.`
- Invalid arguments: `Invalid arguments for tool '<name>'. Expected schema: <JSON schema>`

### Authorization rule

When an `identity` is supplied, the tool runs if **any** of the identity's roles is one of:

| Accepted role | Note |
| --- | --- |
| `'*'` | wildcard |
| `'admin'` | administrative |
| `'user'` | default host role |
| `'tool:execute'` | a role literally named for the permission |
| `tool:<name>` | per-tool role, e.g. `tool:sum` |

This is an inline role-name check, **not** a call into `IdentityManager.hasPermission`. The two are intentionally separate today: the registry works with a bare `Identity` object and does not hold an `IdentityManager`. See [Known gaps](#known-gaps).

## Design notes

- **Authorization precedes validation.** An unauthorized caller gets an auth error rather than a schema dump, so the tool's contract is not leaked.
- **Validation uses `Value.Check`, not `Value.Cast`.** Unexpected arguments are rejected, never coerced.
- **Identity is optional.** Omitting it means "trusted caller" — the path the Pi tool handlers take for tools they register themselves. Pass an identity at any boundary where the caller is not the host.
- **Lookup is by name, last write wins.** No namespacing.

## Known gaps

- The role check duplicates the permission vocabulary hard-coded in `DefaultIdentityManager` (see `@pi-extensions/identity`). An `IdentityManager`-backed registry would be the coherent fix; it has not been done because the registry must stay usable with a bare `Identity`.
- `listTools` returns the live `Tool` objects, not copies.
- No async registration, no disposal, no per-call telemetry.

## Tests

```bash
npx vitest run packages/tools
```

5 tests in `tests/tool-registry.test.ts`. The cross-package integration test at root `tests/layered-architecture.test.ts` also exercises registration, validation, and rejection.

## License

MIT.
