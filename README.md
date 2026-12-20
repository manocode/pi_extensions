# pi-extensions

A TypeScript monorepo of extensions for the [Pi](https://github.com/earendil-works/pi) coding agent.

It ships four installable extensions — **agents**, **workflows**, **graphs**, and **memory** — plus seven supporting libraries they are built on: **observability**, **identity**, **tools**, **planning**, **evaluation**, **connectors**, and **settings**.

> **Status:** pre-1.0. Unit and integration tests pass (118 tests across 24 files), but a live host smoke test with a real model is still outstanding. Several components are deliberately simple reference implementations — see [Known Gaps](#known-gaps).

## Requirements

- Node.js `>=22` (developed on Node 24)
- npm 11+
- TypeScript 7 is installed at the workspace root as a dev dependency

## Quick start

```bash
npm ci
npm run build
npm run setup:pi
npm test
```

`npm run setup:pi` copies `.pi/settings.example.json` to `.pi/settings.json` if the latter does not exist. The settings file points at the **built** entrypoints:

```json
{
  "extensions": [
    "../packages/agents/dist/index.js",
    "../packages/workflows/dist/index.js",
    "../packages/graphs/dist/index.js",
    "../packages/memory/dist/index.js"
  ]
}
```

Launch Pi from this directory and the extensions register their tools, commands, and renderers from `dist`.

## What you get

| Package | Kind | What it adds |
| --- | --- | --- |
| `@pi-extensions/agents` | extension | `agent` / `list_agents` tools, `/agent:<name>` commands, `.pi/agents/*/AGENT.md` discovery |
| `@pi-extensions/workflows` | extension | `workflow_run` tool, `/workflow:<name>` commands, `.pi/workflows/*/WORKFLOW.yaml` execution with sequential and parallel steps |
| `@pi-extensions/graphs` | extension | `graph_run` tool, `/graph:<name>` commands, `.pi/graphs/*/GRAPH.yaml` traversal with conditional branching |
| `@pi-extensions/memory` | extension | `save_memory` / `get_memory` / `list_memories` / `delete_memory` tools backed by markdown files |
| `@pi-extensions/observability` | library | `TelemetryClient` spans and pluggable sinks (no-op by default) |
| `@pi-extensions/identity` | library | In-memory identities, roles, and permission checks |
| `@pi-extensions/tools` | library | Tool registry with TypeBox argument validation and role gating |
| `@pi-extensions/planning` | library | `Planner` contract and a fixed-template `TemplatePlanner` |
| `@pi-extensions/evaluation` | library | `Evaluator` contract and an `ExactMatchEvaluator` |
| `@pi-extensions/connectors` | library | `BaseConnector` contract, registry, and a reference HTTP connector |
| `@pi-extensions/settings` | library | Resolves the resource layout from the `piExtensions` block of `.pi/settings.json` |

Each package has its own `README.md` with API details and its own `AGENTS.md` with agent-facing working rules.

## Repository layout

```text
packages/
  observability/    Telemetry spans and sinks              (no internal deps)
  identity/         Identities, roles, permissions         (no internal deps)
  evaluation/       Evaluator contract                     (no internal deps)
  planning/         Planner contract                       (no internal deps)
  connectors/       Connector contract                     (no internal deps)
  settings/         Storage-layout resolution              (no internal deps)
  tools/            Tool registry                          -> identity
  memory/           Memory service + Pi tools              -> observability
  agents/           Agent service + Pi extension           -> observability, memory, tools, identity, planning
  workflows/        Workflow engine + Pi extension         -> observability, agents, planning, evaluation
  graphs/           Graph engine + Pi extension            -> observability, planning, agents, workflows
apps/               Reserved for top-level applications
.pi/                Extension assets and local settings
scripts/            setup-pi.mjs settings bootstrap
tests/              Cross-package integration tests
```

## Project assets

The four extensions read definitions from `.pi/`:

```text
.pi/
  settings.example.json      Tracked template for .pi/settings.json
  settings.json              Local, machine-specific extension list
  agents/<name>/AGENT.md
  agents/<name>/memory/   Written by the agent at runtime
  agents/<name>/skills/   Optional per-agent SKILL.md folders
  workflows/<name>/WORKFLOW.yaml
  graphs/<name>/GRAPH.yaml   (no example committed yet)
```

Agent memory is deliberately scoped per agent, so one agent's accumulated knowledge does not leak into another's prompt.

### Where resources live

`@pi-extensions/settings` decides which directories are read and written. By default every resource stays inside the project:

| Setting | Reads from | Writes to |
| --- | --- | --- |
| absent or `"Project"` | `<project>/.pi/<kind>` | `<project>/.pi/<kind>` |
| `"Global"` | `<project>/.pi/<kind>`, then `~/.pi/extensions/<kind>` | `~/.pi/extensions/<kind>` |

```json
{
  "piExtensions": { "location": "Global" }
}
```

`location` is read from the project's `.pi/settings.json` and accepts `Project` or `Global` in any casing. The project block overrides the user-level `<agent-dir>/settings.json` (`~/.pi/agent/settings.json` unless `PI_CODING_AGENT_DIR` says otherwise), so `Global` can be enabled once for every repository while a single project can still opt out. A project resource overrides a global one with the same name, so a repository can pin one agent while inheriting the rest, and new resources — saved memories, generated skills — land in the shared directory. Memory searches the write scope first so a freshly saved entry is never shadowed.

The project root is the nearest ancestor of the working directory that contains a `.pi` directory. A missing settings file means `Project`; an unparsable or invalid one is reported on stderr and also falls back to `Project`, so a typo cannot stop the extensions from loading.

Library consumers can call `loadExtensionLayout()` themselves and pass the result as `layout` to `createAgentService`, `WorkflowEngine`, and `createMemoryTools`.

### Agent

An agent is a directory containing `AGENT.md`. The YAML frontmatter is optional; without it the parser falls back to reading a leading `# Heading` plus a description line.

```markdown
---
description: Writes and reviews TypeScript.
model: optional-model-id
allowedTools:
  - read
  - edit
systemPrompt: |
  You are a careful TypeScript engineer.
---

Extra context appended to the agent's system prompt.
```

The directory name is the agent handle. `model` must resolve through the host's model registry or the call fails with a configuration error. `allowedTools` is forwarded to the SDK tool allowlist, not just written into the prompt.

### Workflow

```yaml
name: idea-to-pr
description: Turns an idea into a pull request.
steps:
  - id: design
    agent: architect
    prompt: "Produce a design for:\n\n{{input}}"
  - id: implement
    agent: coder
    prompt: "Implement the design at {{design}}."
  - id: checks
    parallel:
      - id: test
        agent: tester
        prompt: "Test the change described in {{implement}}."
      - id: review
        agent: reviewer
        prompt: "Review the change described in {{implement}}."
```

Prompt templates support `{{input}}` and `{{<stepId>}}` (a trailing `{{<stepId>.output}}` is also accepted). Referencing a step that has not produced output yet throws.

### Graph

```yaml
name: triage
initialNode: attempt
nodes:
  - id: attempt
    type: agent
    config:
      agent: { agentName: coder, prompt: "Fix the issue and reply PASS or FAIL: {{input}}" }
  - id: verdict
    type: condition
    config:
      condition: { expression: "PASS" }
  - id: done
    type: output
    config:
      output: { message: "Fixed: {{outputs.attempt}}" }
  - id: escalate
    type: output
    config:
      output: { message: "Escalating: {{outputs.attempt}}" }
edges:
  - { from: attempt, to: verdict }
  - { from: verdict, to: done, conditionValue: true }
  - { from: verdict, to: escalate, conditionValue: false }
```

Nodes are `agent`, `workflow`, `condition`, or `output`. Every graph must contain a reachable `output` node. Edges may carry a `conditionValue` matched against the producing node's result, with an unconditional edge acting as the default branch. Execution is capped at 50 node transitions.

A bare condition expression is a substring test against earlier string outputs; `nodeId == "value"` and `nodeId != "value"` compare the whole stringified output. There is no general expression language.

## Development commands

```bash
npm run build        # tsc -b across all project references
npm run clean        # tsc -b --clean
npm run typecheck    # tsc -b --pretty false
npm run check        # Biome lint + format + import checks
npm run lint         # Biome lint only
npm run format       # Biome format with fixes
npm run format:check # Biome format check, no writes
npm test             # vitest run (all packages)
npm run test:coverage
npm run test:watch
npm run setup:pi
npm run verify       # check -> format:check -> clean -> build -> typecheck -> test
```

Scope any command to a single package with the workspace flag, for example `npm run build -w @pi-extensions/agents` or `npx vitest run packages/agents`.

`vitest.config.ts` aliases `@pi-extensions/*` to package **source**, so tests never depend on stale `dist` output.

## Security properties

- Graph, workflow, and agent names are validated against `^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$` before being used in a filesystem path.
- Resolved definition paths must stay inside the intended project root (`resolveWithin`).
- Memory names are sanitized before becoming filenames, and memory writes are atomic (temp file plus rename).
- Agent `allowedTools` is passed to the SDK tool allowlist, not only to the prompt.
- The tool registry rejects an invocation from an identity whose roles do not cover `tool:execute` or `tool:<name>`, when an identity is supplied.
- Telemetry records task and input lengths rather than raw task text.
- Session concurrency is bounded per service and process-wide.

## Known gaps

- `@pi-extensions/evaluation` has no tests of its own.
- `npm audit --audit-level=high` passes; low/moderate advisories remain in transitive `minimatch` / `semver` copies pinned by the host SDK.
- Telemetry defaults to a no-op sink. Use `ConsoleTelemetrySink` for local debugging.
- `TemplatePlanner`, `ExactMatchEvaluator`, and `SampleHttpConnector` are intentionally simple reference implementations, not production strategies.
- Identity roles are in memory only; there is no persistence layer and no host-specific user-to-identity mapping.
- `piExtensions.location` is understood by this suite only; the host ignores the key.
- `.pi/graphs/` has no committed example, and `apps/` is empty — both are placeholders.
- A live smoke test with a real model, real agent calls, and real workflow/graph execution is still required before release.

## License

MIT. See [LICENSE](LICENSE).
