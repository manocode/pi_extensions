# AGENTS.md — pi-extensions

Working contract for AI coding agents modifying this repository. Read this before your first edit; it is the difference between a change that lands and one that gets reverted.

Human-facing orientation lives in [`README.md`](./README.md). Package-local rules live in `packages/<name>/AGENTS.md` — **read the package one before editing that package.**

## What this repo is

A TypeScript monorepo (npm workspaces) of extensions for the Pi coding agent. Four packages are Pi extensions with `src/index.ts` as a default-exported entrypoint; seven are plain libraries.

## Commands

Run everything from the repository root.

| Task | Command |
| --- | --- |
| Install | `npm ci` |
| Build all | `npm run build` |
| Build one | `npm run build -w @pi-extensions/<name>` |
| Typecheck only | `npm run typecheck` |
| Lint + format + imports | `npm run check` |
| Fix formatting | `npm run format` |
| Test all | `npm test` |
| Test one package | `npx vitest run packages/<name>` |
| Full gate | `npm run verify` |

`npm run verify` is the definition of green: `check -> format:check -> clean -> build -> typecheck -> test`. Run it before declaring work done. Current baseline: **118 tests, 24 files, all passing.**

Note that `npm run build` and `npm run typecheck` emit different diagnostics — `build` produces output, `typecheck` runs `tsc -b --pretty false`. Both must be clean.

## Dependency order

`tsconfig.json` at the root is a solution file listing project references. Build order is derived from `references` in each package's `tsconfig.json`, so the graph below is enforced by the compiler:

```text
observability   (no internal deps)
identity        (no internal deps)
evaluation      (no internal deps)
planning        (no internal deps)
connectors      (no internal deps)
settings        (no internal deps)

tools        -> identity
memory       -> observability, settings
agents       -> observability, memory, tools, identity, planning, settings
workflows    -> observability, agents, planning, evaluation, settings
graphs       -> observability, planning, agents, workflows, settings
```

`settings` is the shared leaf for storage-layout resolution. It exists instead of a helper in `agents` or `memory` because `agents` already depends on `memory`, so a helper in either would create a cycle. Everything that reads or writes agents, workflows, graphs, or memory goes through `ExtensionLayout` — do not hand-build `.pi/<kind>` paths in a package.

When you add an import of `@pi-extensions/*` to a package:

1. Add the dependency to that package's `package.json` (`"@pi-extensions/<name>": "*"`) — this monorepo uses `*`, not `workspace:*`.
2. Add `{ "path": "../<name>" }` to that package's `tsconfig.json` `references`.
3. If the package is new, add it to the root `tsconfig.json` `references` **and** the `for` list in `.github/workflows/ci.yml`.
4. Never create a cycle. `graphs -> workflows -> agents` is the longest chain; keep it that way.

`vitest.config.ts` aliases `@pi-extensions/*` to package `src`, so tests always see source. The alias table is hand-maintained — add new packages there too.

## Layering rules

Every library package uses the same three-layer shape. Follow it, because the root `tests/layered-architecture.test.ts` and reviewer expectations both assume it:

- `src/domain/` — entities, value types, interfaces. **No imports from `application/` or `infrastructure/`.** No Node built-ins except where the domain genuinely models a file system concept (currently: never).
- `src/application/` — orchestration and services. Depends on domain interfaces only, never on concrete infrastructure.
- `src/infrastructure/` — implementations of domain interfaces, plus host SDK adapters.
- `src/index.ts` — the public surface. Export what consumers need; do not re-export `infrastructure` internals that are not part of the contract.

Concrete classes are injected into services through constructors. If you find yourself importing a concrete class from `infrastructure/` inside `application/`, you are breaking the pattern — inject it instead.

## Coding standards

- TypeScript strict mode, `target: ES2022`, `module`/`moduleResolution: NodeNext`. Relative imports **must** end in `.js` (`import { x } from './y.js'`).
- `composite: true` with `declaration` and `declarationMap` — do not disable these in a package.
- Biome enforces 4-space indent, 120-column lines, single quotes, semicolons, and trailing commas. Do not hand-format around it; run `npm run format`.
- Every class gets a one-sentence comment above it describing **responsibility** (what it does / why it exists), not identity. Do not write `// The Foo class`. Interface members use `/** */` doc comments only where the contract is non-obvious.
- Public API types are `readonly` where the value is not meant to be mutated in place.
- Validate runtime input at the boundary (TypeBox for tool parameters, explicit guards for YAML and filesystem data). Internal code may then trust its types.
- Prefer reusing `@earendil-works/pi-*` (`pi-coding-agent`, `pi-ai`, `pi-tui`) over hand-rolling. Read the installed package source under `node_modules/@earendil-works/` before inventing an abstraction — `defineTool`, `createAgentSession`, and the `ExtensionAPI` surface are the authority.

## Invariants — do not regress these

These are load-bearing and are covered by tests. If a change requires relaxing one, say so explicitly rather than quietly deleting the test.

1. **Path safety.** Any user-supplied resource name goes through `assertResourceName(name, kind)` and `resolveWithin(rootDir, ...)` (both in `@pi-extensions/agents`, `src/utils.ts`). No raw `path.join(root, userInput)`.
2. **Atomic memory writes.** `FileSystemMemoryRepository.save` writes to a temp file and renames, with a per-file promise queue because Windows refuses to rename over an existing file. Do not simplify this to `fs.writeFile` on the destination.
3. **Memory name sanitization.** `sanitizeName` strips traversal sequences and rejects empty/`.`/`..`. It must also round-trip content that itself contains `---` frontmatter delimiters.
4. **Session accounting.** Every acquired slot from `globalSessionLimiter` must be released in a `finally`. `AgentService.startAgent` releases on executor failure; `SessionManager.delete` releases via its `onDelete` callback.
5. **Storage layout comes from `piExtensions.location`.** `.pi/settings.json` decides whether resources are project-local or shared, falling back to the user-level `<agent-dir>/settings.json` when the project does not define the block. `Project` (the default) uses only `<project>/.pi`; `Global` reads `<project>/.pi` first and `~/.pi/extensions` second, and writes new resources to the shared directory. Read layers resolve through `ExtensionLayout`, never through a hard-coded path join. The parser throws on an invalid value, but the file reader warns, skips that file, and continues so a typo cannot stop the host from loading its extensions.
6. **Bounded execution.** `GraphEngine.MAX_ITERATIONS` (50), `WorkflowEngine.MAX_PARALLEL_AGENTS` (4), and `executionTimeoutMs` all exist to stop runaway agents. Do not raise them without a stated reason.
7. **Template resolution failures are loud.** A `{{stepId}}` referencing missing output throws with the list of available keys. Do not degrade to empty strings.
8. **Telemetry carries no payloads.** Record lengths and identifiers, never task text or memory content.
9. **Tool authorization precedes validation.** `DefaultToolRegistry.executeTool` checks identity roles before `Value.Check`, so an unauthorized caller learns nothing about the schema.

## Testing conventions

- Vitest, files named `*.test.ts` under `packages/<name>/tests/` or root `tests/`.
- `vitest.config.ts` includes `packages/**/tests/**/*.test.ts` and `tests/**/*.test.ts`. `packages/agents/tests/smoketests/run.ts` is a manual script and is deliberately **not** collected — do not rename it to `*.test.ts` without making it self-verifying.
- Tests import from `../src/...` directly, not from `dist`.
- Filesystem tests use `mkdtemp` under `os.tmpdir()` and clean up in `afterEach`. Use temporary directories, never fixtures inside the repo.
- `@pi-extensions/evaluation` currently ships no tests — adding them is an open, welcome task.

## Repository gotchas

- **`.gitignore` hides the assets you probably want to version.** `.pi/*` is ignored with a single exception for `.pi/settings.json`; `.pi/agents/` and `.pi/workflows/` exist on disk but are untracked, as is `.github/*`. If a change is meant to be committed, use `git add -f` for those paths, or fix the ignore rules deliberately rather than assuming a file "showed up".
- **`.pi/settings.json` is tracked** and machine-specific. Do not rewrite it to point at another checkout's paths.
- **`dist/` is build output and gitignored.** Never edit it by hand; extension entrypoints in `settings.json` reference `dist`, so a source change needs `npm run build` before it is observable in a live Pi session.
- **`apps/` is empty** and reserved. Do not create packages there without asking.
- **`.pi/graphs/` does not exist yet**, so the graphs extension registers no `/graph:*` commands in this repository. `graph_run` still works for any graph you add.
- **`.pi/settings.json` now carries `piExtensions.location`.** Setting it to `Global` makes the live extension load `~/.pi/extensions/agents|workflows|graphs|memory` after the project directories; the same key in `<agent-dir>/settings.json` makes that the default for every repository. The tracked `.pi/settings.json` is machine-specific — do not flip it to `Global` in a commit.
- **Skills have two scopes.** `.pi/skills/` belongs to the main agent; agents keep theirs under `.pi/agents/<agent>/skills/<skill>/SKILL.md`, and `PiAgentExecutor` injects a manifest of those into the agent system prompt. Do not point agents at the shared directory.
- **`packages/memory/package.json` lacks a `pi` field** while `agents`, `workflows`, and `graphs` have one. This is existing inconsistency, not intent — confirm before normalizing it.
- **`packages/agents/tests/smoketests/run.ts`** contains stale comments quoting an older `callAgent` signature. Do not treat its comments as documentation.

## Things not to do

- Do not modify anything under `node_modules/`.
- Do not hand-edit `package-lock.json`. Change `package.json` and let npm update the lock.
- Do not disable Biome rules or add `// biome-ignore` to silence a real finding.
- Do not weaken a test assertion to make a change pass. Fix the change or raise the conflict.
- Do not add a dependency to a `domain/` or `application/` layer when a domain interface would do.
- Do not implement code changes when the request is a question. Answer it.
