# AGENTS.md — @pi-extensions/subagents

Package-local working rules. The root [`AGENTS.md`](../../AGENTS.md) also applies.

## What this package is

The largest package in the monorepo: a Pi extension *and* the library that `workflows` and `graphs` import for sub-agent execution, path safety, and project-root discovery.

It owns three things other packages depend on:

- `assertResourceName`, `resolveWithin`, `findProjectRoot` in `src/utils.ts` — shared with `@pi-extensions/workflows` and `@pi-extensions/graphs`. **Their signatures and error messages are public API.** Changing them is a cross-package change.
- `createSubAgentService` / `SubAgentService` — the execution engine behind `workflow_run` and `graph_run`.
- The memory tool names (`save_memory`, `get_memory`, `list_memories`, `delete_memory`) from `@pi-extensions/memory`, which `PiSubAgentExecutor` injects into every sub-agent session.

## Layout

```text
src/
  domain/
    sub-agent.ts           SubAgent entity
    sub-agent-repo.ts      SubAgentRepository
    sub-agent-executor.ts  SubAgentExecutor
    sub-agent-session.ts   SubAgentSession (abstract), event types, contexts, metrics
    event-stream.ts        EventStream<T> — typed listener registry
    config.ts              SubAgentServiceConfig, SubAgentServiceContext, DEFAULT_SUB_AGENT_CONFIG
    errors.ts              SubAgentDomainError and subclasses
  application/
    sub-agent-service.ts         SubAgentService (orchestration, quota, breadcrumbs)
    session-manager.ts           SessionManager (TTL pruning)
    global-session-limiter.ts    GlobalSessionLimiter + process-wide singleton
    sub-agent-tools.ts           subagent, list_subagents tools
    sub-agent-commands.ts        SubAgentCommand factory
    sub-agent-handlers.ts        SubAgentCommandHandler, InputHandler (mention grammar)
    planning-sub-agent.ts        PlanningSubAgent
  infrastructure/
    file-sub-agent-repo.ts       SUBAGENT.md parsing
    pi-sub-agent-executor.ts     createAgentSession, tool gating, system prompt, skills manifest
    pi-sub-agent-session.ts      SDK session wrapper with timeout
    sub-agent-factory.ts         createSubAgentService wiring
    sub-agent-message-renderer.ts
    tui-state-store.ts           TUIStateStore (process-wide singleton)
  utils.ts
  index.ts
tests/
  file-sub-agent-repo.test.ts
  global-session-limiter.test.ts
  global-session-quota.test.ts
  integration.test.ts
  pi-sub-agent-session.test.ts
  sub-agent-service.test.ts
  tui-state-store.test.ts
  smoketests/run.ts            manual script, NOT collected by vitest
```

## Commands

```bash
npm run build -w @pi-extensions/subagents
npx vitest run packages/subagents
```

Dependencies: `@earendil-works/pi-ai`, `-coding-agent`, `-tui`, `@pi-extensions/{identity,memory,observability,planning,tools}`, `js-yaml`, `typebox`. Adding another is a design decision, not a detail — the domain and application layers should stay SDK-free.

## Invariants — do not regress these

1. **Quota accounting is symmetric.** `startSubAgent` calls `globalSessionLimiter.tryAcquire()`, releases it in the executor-failure `catch`, and `SessionManager.delete` releases it through its `onDelete` callback. Every new exit path must release exactly once; the limiter only decrements while `active > 0`, so a double release silently under-counts.
2. **`callSubAgent` cleans up in `finally` and swallows cleanup errors.** A `dispose()` failure must not replace the real result or error.
3. **`assertResourceName` gates every path built from a name.** `FileSubAgentRepository.findById` and `findAll` both validate before `resolveWithin`. Never `join(baseDir, type)` directly.
4. **Missing files are `null` / skipped, not errors.** Only non-`ENOENT` I/O errors propagate. `findAll` skips directories without a `SUBAGENT.md`.
5. **Frontmatter parsing is non-greedy and anchored** — same rule as `@pi-extensions/memory`. Content after the block is the agent's context; it may contain `---`.
6. **A missing `model` fails the call.** `SubAgentConfigurationException` rather than silent fallback to the parent model. This is deliberate: a sub-agent's model is part of its definition.
7. **Memory tools are always injected**, even when `allowedTools` omits them. Per-agent memory is the package's main differentiator; removing it changes every sub-agent's behaviour.
8. **Denied tools are skipped, not fatal.** A tool the identity cannot use is logged as `tool_denied` telemetry and dropped from `customTools`.
9. **`EventStream`, not `EventEmitter`.** The domain layer must stay free of Node built-ins; `SubAgentSession` exposes `on`/`off`/`emit` over the private stream.
10. **Session lifecycle is owned by `SessionManager`.** Nothing else disposes sessions or clears the prune timer.

## Known layering wart

`application/sub-agent-service.ts` imports `PiSubAgentSession` from `infrastructure/` for an `instanceof` check before attaching metrics. This is a real violation of the layering rule. If you touch it, prefer moving the metrics assignment behind an interface method rather than adding more infrastructure imports to `application/`. Do not "fix" it by deleting the metrics block — timings are part of the output.

## Adding a sub-agent-facing feature

- New capability in how agents are managed → interface in `domain/`, orchestration in `application/`, concrete code in `infrastructure/`.
- New tool or command → `application/sub-agent-tools.ts` / `sub-agent-commands.ts`, registered in `src/index.ts`. Tool parameter schemas use `typebox`.
- New session state → extend `SubAgentSession`; keep `sendPrompt`, `stop`, `dispose`, `getLastResponse` abstract.

## Gotchas

- **Command handles are derived, not declared.** `src/index.ts` lowercases the name and replaces runs of non-`[a-z0-9_-]` with `-`. Duplicate handles are skipped with a `console.warn`; there is no error surface for them.
- **`/subagent:<handle>` is matched by `^\/subagent:([\w-]+)\s+([\s\S]+)$`** in `sub-agent-handlers.ts`. Changing the handle sanitizer without changing this regex breaks the input hook silently.
- **`tests/smoketests/run.ts` is stale.** Its comments quote an older `callSubAgent(type, task, onUpdate)` signature and it is excluded from Vitest by the `*.test.ts` include pattern. Do not treat it as documentation, and do not rename it to `*.test.ts` without making it self-verifying.
- **`globalSessionLimiter` and `TUIStateStore` are module-level singletons.** Tests that exercise quota must account for state leaking between files; the existing tests do.
- **`createSubAgentService` registers the `host-agent` identity** with role `user` when the supplied `IdentityManager` lacks it. Removing that makes every sub-agent call unauthorized when a custom manager is passed in.

## Testing

Vitest, files under `tests/*.test.ts`, importing from `../src/...`. Mocks live in `tests/smoketests/mocks.ts` (`MockSubAgentRepo`, `MockSubAgentExecutor`, `MockSubAgentSession`, `MockTelemetryClient`) — reuse them rather than inventing new fakes. Filesystem tests use `mkdtemp` and clean up.

Before calling a change done, run the full repository gate: `npm run verify`. This package is `workflows`' and `graphs`' dependency, so its type surface is load-bearing.
