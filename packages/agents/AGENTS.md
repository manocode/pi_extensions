# AGENTS.md — @pi-extensions/agents

Package-local working rules. The root [`AGENTS.md`](../../AGENTS.md) also applies.

## What this package is

The largest package in the monorepo: a Pi extension *and* the library that `workflows` and `graphs` import for agent execution, path safety, and project-root discovery.

It owns three things other packages depend on:

- `assertResourceName`, `resolveWithin`, `findProjectRoot` in `src/utils.ts` — shared with `@pi-extensions/workflows` and `@pi-extensions/graphs`. **Their signatures and error messages are public API.** Changing them is a cross-package change.
- `createAgentService` / `AgentService` — the execution engine behind `workflow_run` and `graph_run`.
- The memory tool names (`save_memory`, `get_memory`, `list_memories`, `delete_memory`) from `@pi-extensions/memory`, which `PiAgentExecutor` injects into every agent session.

## Layout

```text
src/
  domain/
    agent.ts           Agent entity
    agent-repo.ts      AgentRepository
    agent-executor.ts  AgentExecutor
    agent-session.ts   AgentSession (abstract), event types, contexts, metrics
    event-stream.ts    EventStream<T> — typed listener registry
    config.ts          AgentServiceConfig, AgentServiceContext, DEFAULT_AGENT_CONFIG
    errors.ts          AgentDomainError and subclasses
  application/
    agent-service.ts           AgentService (orchestration, quota, breadcrumbs)
    session-manager.ts         SessionManager (TTL pruning)
    global-session-limiter.ts  GlobalSessionLimiter + process-wide singleton
    agent-tools.ts             agent, list_agents tools
    agent-commands.ts          AgentCommand factory
    agent-handlers.ts          AgentCommandHandler, InputHandler (mention grammar)
    planning-agent.ts          PlanningAgent
  infrastructure/
    file-agent-repo.ts         AGENT.md parsing for one scope
    layered-agent-repo.ts      LayeredAgentRepository — first scope wins, findAll merges by name
    pi-agent-executor.ts       createAgentSession, tool gating, system prompt, skills manifest
    pi-agent-session.ts        SDK session wrapper with timeout
    agent-factory.ts           createAgentService wiring
    agent-message-renderer.ts
    tui-state-store.ts         TUIStateStore (process-wide singleton)
  utils.ts
  index.ts
tests/
  file-agent-repo.test.ts
  global-session-limiter.test.ts
  global-session-quota.test.ts
  integration.test.ts
  pi-agent-session.test.ts
  agent-service.test.ts
  layered-agent-repo.test.ts
  tui-state-store.test.ts
  smoketests/run.ts               manual script, NOT collected by vitest
```

## Commands

```bash
npm run build -w @pi-extensions/agents
npx vitest run packages/agents
```

Dependencies: `@earendil-works/pi-ai`, `-coding-agent`, `-tui`, `@pi-extensions/{identity,memory,observability,planning,settings,tools}`, `js-yaml`, `typebox`. Adding another is a design decision, not a detail — the domain and application layers should stay SDK-free.

## Invariants — do not regress these

1. **Quota accounting is symmetric.** `startAgent` calls `globalSessionLimiter.tryAcquire()`, releases it in the executor-failure `catch`, and `SessionManager.delete` releases it through its `onDelete` callback. Every new exit path must release exactly once; the limiter only decrements while `active > 0`, so a double release silently under-counts.
2. **`callAgent` cleans up in `finally` and swallows cleanup errors.** A `dispose()` failure must not replace the real result or error.
3. **`assertResourceName` gates every path built from a name.** `FileAgentRepository.findById` and `findAll` both validate before `resolveWithin`. Never `join(baseDir, type)` directly.
4. **Directories come from `ExtensionLayout`, not `join(projectRoot, '.pi', 'agents')`.** `createAgentService` builds one `FileAgentRepository` per read layer and wraps them in `LayeredAgentRepository` (first layer wins, `findAll` merges by name). `PiAgentExecutor` receives the same layers as `AgentResourceDirs` and uses them for per-agent memory and `skills/` discovery, so a `Global` layout changes all three together. The constructor default — a single `<cwd>/.pi/agents` — exists only for direct construction in tests.
5. **Missing files are `null` / skipped, not errors.** Only non-`ENOENT` I/O errors propagate. `findAll` skips directories without an `AGENT.md`.
6. **Frontmatter parsing is non-greedy and anchored** — same rule as `@pi-extensions/memory`. Content after the block is the agent's context; it may contain `---`.
7. **A missing `model` fails the call.** `AgentConfigurationException` rather than silent fallback to the parent model. This is deliberate: an agent's model is part of its definition.
8. **Memory tools are always injected**, even when `allowedTools` omits them. Per-agent memory is the package's main differentiator; removing it changes every agent's behaviour.
9. **Denied tools are skipped, not fatal.** A tool the identity cannot use is logged as `tool_denied` telemetry and dropped from `customTools`.
10. **`EventStream`, not `EventEmitter`.** The domain layer must stay free of Node built-ins; `AgentSession` exposes `on`/`off`/`emit` over the private stream.
11. **Session lifecycle is owned by `SessionManager`.** Nothing else disposes sessions or clears the prune timer.

## Known layering wart

`application/agent-service.ts` imports `PiAgentSession` from `infrastructure/` for an `instanceof` check before attaching metrics. This is a real violation of the layering rule. If you touch it, prefer moving the metrics assignment behind an interface method rather than adding more infrastructure imports to `application/`. Do not "fix" it by deleting the metrics block — timings are part of the output.

## Adding an agent-facing feature

- New capability in how agents are managed → interface in `domain/`, orchestration in `application/`, concrete code in `infrastructure/`.
- New tool or command → `application/agent-tools.ts` / `agent-commands.ts`, registered in `src/index.ts`. Tool parameter schemas use `typebox`.
- New session state → extend `AgentSession`; keep `sendPrompt`, `stop`, `dispose`, `getLastResponse` abstract.

## Gotchas

- **Command handles are derived, not declared.** `src/index.ts` lowercases the name and replaces runs of non-`[a-z0-9_-]` with `-`. Duplicate handles are skipped with a `console.warn`; there is no error surface for them.
- **`/agent:<handle>` is matched by `^\/agent:([\w-]+)\s+([\s\S]+)$`** in `agent-handlers.ts`. Changing the handle sanitizer without changing this regex breaks the input hook silently.
- **`tests/smoketests/run.ts` is stale.** Its comments quote an older `callAgent(type, task, onUpdate)` signature and it is excluded from Vitest by the `*.test.ts` include pattern. Do not treat it as documentation, and do not rename it to `*.test.ts` without making it self-verifying.
- **`globalSessionLimiter` and `TUIStateStore` are module-level singletons.** Tests that exercise quota must account for state leaking between files; the existing tests do.
- **`createAgentService` registers the `host-agent` identity** with role `user` when the supplied `IdentityManager` lacks it. Removing that makes every agent call unauthorized when a custom manager is passed in.

## Testing

Vitest, files under `tests/*.test.ts`, importing from `../src/...`. Mocks live in `tests/smoketests/mocks.ts` (`MockAgentRepo`, `MockAgentExecutor`, `MockAgentSession`, `MockTelemetryClient`) — reuse them rather than inventing new fakes. Filesystem tests use `mkdtemp` and clean up.

Before calling a change done, run the full repository gate: `npm run verify`. This package is `workflows`' and `graphs`' dependency, so its type surface is load-bearing.
