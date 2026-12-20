# @pi-extensions/agents

A Pi extension that discovers specialized agents from `.pi/agents/*/AGENT.md` — plus `~/.pi/extensions/agents/*/AGENT.md` when `piExtensions.location` is `Global` — and lets the main agent delegate to them.

Each agent runs as its own Pi agent session with its own system prompt, optional model, optional tool allowlist, and its own private memory directory. The main agent gets two tools, a set of slash commands, and a custom renderer for agent output.

## Install

Workspace-local:

```bash
npm install @pi-extensions/agents -w @pi-extensions/<consumer>
```

Registered in `.pi/settings.json`:

```json
{ "extensions": ["../packages/agents/dist/index.js"] }
```

The package also declares a `pi` field pointing at `./src/index.ts`, so it can be installed as a Pi package directly.

## Defining an agent

An agent is a directory whose name is the handle:

```text
.pi/agents/
  architect/AGENT.md
  coder/AGENT.md
```

`AGENT.md` may start with YAML frontmatter:

```markdown
---
description: Technical architect focused on design and API contracts.
model: some-model-id
allowedTools:
  - read
  - edit
systemPrompt: |
  You are the technical architect.
---

The Markdown body is appended as additional context.
```

| Field | Effect |
| --- | --- |
| `description` | Shown in `/agents` and used as the command description. Falls back to `''`. |
| `model` | Resolved through the host's model registry. **A missing model is a hard error**, not a fallback to the parent's model. |
| `allowedTools` (or `allowed_tools`) | Forwarded to the SDK tool allowlist. Memory tool names are appended automatically. |
| `systemPrompt` | Passed as the session's system prompt. |
| body | Appended as extra context. |

Frontmatter is optional. Without it the parser reads a leading `# Heading`, takes the next non-empty line as the description, and treats the rest as context.

Handles must match `^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$`. Anything else is skipped at registration with a `console.warn`.

## What the extension registers

| Kind | Name | Notes |
| --- | --- | --- |
| Tool | `agent` | Parameters `{ type, task }`. |
| Tool | `list_agents` | No parameters. Returns newline-separated names, or `No agents found.` |
| Command | `/agent:<handle>` | One per discovered agent; the handle is the lowercased, sanitized directory name. |
| Command | `/agents` | Lists available agents with descriptions. |
| Renderer | `agent` | Custom message renderer for agent output. |
| Hook | `input` | Intercepts `/agent:<handle> <message>` typed into the prompt. |

Command registration is best-effort: if discovery throws, the error is logged and the tools still register.

## Programmatic use

```ts
import { createAgentService, findProjectRoot } from '@pi-extensions/agents';
import { loadExtensionLayout } from '@pi-extensions/settings';

const root = findProjectRoot(process.cwd()) ?? process.cwd();
const service = createAgentService({ cwd: root });
// or pass a pre-resolved layout:
const serviceWithLayout = createAgentService({ cwd: root, layout: loadExtensionLayout({ cwd: root }) });
try {
    const result = await service.callAgent('architect', 'Design the memory layout');
    console.log(result);
} finally {
    await service.dispose();   // stops sessions and the prune timer
}
```

`createAgentService(ctx)` wires the file repository, the Pi executor, and the default telemetry/tools/identity implementations. It also registers the `host-agent` identity (role `user`) if the supplied `IdentityManager` does not already have it.

## API

### `AgentService`

| Method | Behaviour |
| --- | --- |
| `callAgent(type, task, onUpdate?, identityId?, parentContext?)` | Starts a session, returns `getLastResponse()`, then disposes the session. Errors during cleanup are swallowed so they cannot mask the original failure. |
| `startAgent(type, task, onUpdate?, identityId?, context?)` | Acquires a per-service and a process-wide slot, creates the session, registers it. Returns `{ sessionId, session }`. Releases the global slot if the executor throws. |
| `steerAgent(sessionId, prompt)` | Sends another prompt to an active session. |
| `stopAgent(sessionId)` | Disposes and removes a session. |
| `listAgents()` | Delegates to the repository. |
| `dispose()` | Disposes every session and stops the prune timer. |

### `PlanningAgent`

Wraps an `AgentService` and a `Planner`: `executeGoal(agentType, goal)` creates a plan and runs one agent call per step, concatenating step descriptions and results. Defaults to `TemplatePlanner`.

### Utilities

| Function | Purpose |
| --- | --- |
| `assertResourceName(name, kind?)` | Rejects names that do not match `^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$`. Shared with `workflows` and `graphs`. |
| `resolveWithin(rootDir, ...segments)` | Resolves and rejects any path escaping `rootDir`. |
| `findProjectRoot(startDir)` | Walks upward looking for `.pi`; returns `null` if it reaches the filesystem root. |

### Configuration

`AgentServiceConfig` / `AgentServiceContext`, with defaults in `DEFAULT_AGENT_CONFIG`:

| Option | Default |
| --- | --- |
| `cwd` | `process.cwd()` |
| `sessionTtl` | 30 minutes |
| `pruneInterval` | 5 minutes |
| `maxConcurrentSessions` | 10 (per service) |
| `executionTimeoutMs` | 10 minutes |
| `identityId` | `'host-agent'` |

A process-wide `globalSessionLimiter` caps total concurrent sessions at 10 across all service instances.

### Errors

All extend `AgentDomainError`: `AgentNotFoundException`, `AgentSessionNotFoundException`, `AgentQuotaError`, `AgentTimeoutError`, `TransientExecutionError`, `AgentConfigurationException`.

## Execution lifecycle

What actually happens on every agent call, in order:

1. **Lookup.** `FileAgentRepository` parses `<agentsDir>/<type>/AGENT.md`. `createAgentService` builds one repository per read layer and wraps them in `LayeredAgentRepository`, which returns the first hit and merges `findAll` by agent name. A missing file is `AgentNotFoundException`.
2. **Quota.** The per-service limit (`maxConcurrentSessions`, 10) and the process-wide `globalSessionLimiter` (10) are both checked before any session is created.
3. **Session creation.** `PiAgentExecutor` resolves the model, builds the tool set, and calls `createAgentSession`.
4. **Tool gating.** Each entry in `allowedTools` is checked against the identity via `authorize(identityId, 'tool:<name>')` or `authorize(identityId, 'tool:execute')`. Denied tools are skipped and recorded as a `tool_denied` telemetry event — they do not fail the call. The four memory tools are **always** added regardless of `allowedTools`.
5. **System prompt assembly.** `systemPrompt` from frontmatter, or a generated default that embeds the agent name, description, and context, plus a mandatory-memory-usage section. Then a skills manifest, then a restricted-tools note when `allowedTools` is set.
6. **Skill discovery.** `<agentsDir>/<agent>/skills/<skill>/SKILL.md` directories are read from every read layer, highest precedence first, and deduplicated by skill name. The first line of each becomes the description in a `<skills>` manifest injected into the system prompt. Agents are told to keep their skills under their own directory and **not** to use the shared `.pi/skills/` (reserved for the main agent).
7. **Prompt.** `sendPrompt` runs with `executionTimeoutMs` (10 min) enforced via `Promise.race`, aborting the session on timeout and raising `AgentTimeoutError`. Failures are wrapped in `TransientExecutionError`.
8. **Cleanup.** `dispose()` runs the session teardown and releases the global slot.

## Architecture

Standard three-layer split, with the Pi SDK confined to infrastructure:

```text
domain/          Agent, AgentRepository, AgentExecutor, AgentSession,
                 EventStream, config, errors
application/     AgentService, SessionManager, GlobalSessionLimiter,
                 agentTool/listAgentsTool, AgentCommand, handlers,
                 PlanningAgent
infrastructure/  FileAgentRepository, PiAgentExecutor, PiAgentSession,
                 createAgentService, agentMessageRenderer, TUIStateStore
```

`AgentSession` is an abstract class exposing `on`/`off`/`emit` over a private `EventStream` (`UPDATE`, `TEXT_DELTA`, `TOOL_CALL`, `REASONING`, `COMPLETE`, `ERROR`), so the application layer never touches `EventEmitter` or SDK event shapes.

## Tests

```bash
npx vitest run packages/agents
```

24 tests across 7 files: repository parsing, session limiter, global quota, service behaviour, SDK session behaviour, TUI state, and an integration test.

`tests/smoketests/run.ts` is a **manual** script, not collected by Vitest (the include pattern only matches `*.test.ts`).

## Known gaps

- The `model` on an agent must already exist in the host's model registry; there is no model fallback chain.
- `startAgent` performs the whole prompt run inside session creation, so there is no window in which a caller can steer a session before its first response. `steerAgent` is only useful for sessions you create and keep yourself.
- Sessions are keyed by `${type}-${Date.now()}-${random}`; ids are not stable across restarts and are not persisted.
- The generated default system prompt is long and opinionated (it mandates memory use). Agents that define `systemPrompt` lose the automatic skills manifest guidance, though the manifest is still appended.
- Host-specific user→identity mapping is not implemented; pass an `IdentityManager` and `identityId` in.
- `tests/smoketests/run.ts` still contains comments referring to an older `callAgent` signature.

## License

MIT.
