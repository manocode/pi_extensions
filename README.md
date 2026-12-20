# pi-extensions

A TypeScript monorepo of extensions for the Pi coding agent. It provides sub-agent orchestration, YAML workflows, graph-based execution, persistent memory, and supporting identity, planning, evaluation, observability, tool, and connector packages.

> **Status:** P0, P1, and P2 implementation work are complete. A live host smoke test is still required before calling this production-ready. See `docs/CODE_REVIEW_AND_REMEDIATION.md` for the full review, decisions, and remaining work.

## Requirements

- Node.js `>=22` (tested on Node 24)
- npm 11+
- TypeScript 7.0.2 (installed at the workspace root)

## Quick Start

```bash
npm ci
npm run build
npm run setup:pi
npm test
```

`npm run setup:pi` creates a local `.pi/settings.json` from `.pi/settings.example.json` if one does not already exist. The settings file points at the built extension entrypoints:

```json
{
  "extensions": [
    "../packages/subagents/dist/index.js",
    "../packages/workflows/dist/index.js",
    "../packages/graphs/dist/index.js",
    "../packages/memory/dist/index.js"
  ]
}
```

Then launch Pi in this project. The extensions register their commands and tools from the built `dist` output.

## Verify Everything

```bash
npm run verify
```

This runs:

```text
check -> format:check -> clean -> build -> typecheck -> test
```

Current expected result: no lint/format findings, zero TypeScript diagnostics, and 86 passing tests.

## Repository Layout

```text
packages/
  connectors/       Connector registry and sample HTTP connector
  evaluation/       Evaluator interface and exact-match evaluator
  graphs/           Graph loader, validator, and execution engine
  identity/         In-memory role-based identity manager
  memory/           Semantic/episodic memory tools and filesystem repository
  observability/    Telemetry interface and default client
  planning/         Planner interface and template planner
  subagents/        Sub-agent discovery, sessions, executor, and TUI renderer
  tools/            Tool registry and TypeBox validation
  workflows/        YAML workflow loader, validator, and execution engine
.pi/
  subagents/        Tracked SUBAGENT.md definitions
  workflows/        Tracked WORKFLOW.yaml definitions
  graphs/           Tracked graph definitions
  settings.example.json
scripts/
  setup-pi.mjs      Local settings bootstrap
docs/
  CODE_REVIEW_AND_REMEDIATION.md
  ADR-001-graph-conditions.md
  ADR-002-pi-assets.md
```

## `.pi` Assets

Sub-agent, workflow, and graph definitions are project assets and are tracked. Local machine settings remain in `.pi/settings.json`, which is gitignored.

A sub-agent is a directory containing `SUBAGENT.md`:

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

Additional context for the sub-agent.
```

A workflow is a directory containing `WORKFLOW.yaml`. A graph is a directory containing `GRAPH.yaml`. Both are validated before execution.

## Security Notes

- Graph, workflow, and sub-agent names are validated before being used in filesystem paths.
- Resolved paths are confined to the intended project root.
- Sub-agent `allowedTools` is passed to the SDK tool allowlist, not only to the prompt.
- The tool registry rejects an identity without a matching role/permission when an identity is supplied.
- Telemetry records task/input lengths rather than raw task text.
- `createSubAgentService` registers a `host-agent` identity by default; callers can pass a different `identityId` or an `IdentityManager`.

Host-specific identity derivation (mapping a real user/session to an identity) is still project-specific. Pass an `IdentityManager` and `identityId` from the host integration if you need that boundary.

## Development Commands

```bash
npm run build       # tsc -b across all project references
npm run check         # Biome lint + format + import checks
npm run lint          # Biome lint only
npm run format        # Biome format with fixes
npm run format:check  # Biome format check without writes
npm run clean         # tsc -b --clean
npm run typecheck     # tsc -b --pretty false
npm test              # vitest run
npm run test:coverage # vitest with V8 coverage
npm run test:watch    # vitest watch mode
npm run setup:pi      # copy the settings example when missing
npm run verify        # check + format check + clean + build + typecheck + test
```

Tests resolve `@pi-extensions/*` to package `src` through `vitest.config.ts`, so they do not depend on stale `dist` output.

## Known Gaps

- CI also runs coverage without thresholds, a high-severity dependency audit, entrypoint imports, and `npm pack --dry-run` for every package.
- `npm audit --audit-level=high` passes; three low/moderate advisories remain in transitive `minimatch`/`semver` dependencies until the host SDK updates them.
- Telemetry defaults to a no-op sink. Use `ConsoleTelemetrySink` for local debugging.
- Some components are intentionally simple stubs (`TemplatePlanner`, `ExactMatchEvaluator`, `SampleHttpConnector`).
- Identity roles are in-memory; there is no persistence layer.
- A live host smoke test with a real model and real sub-agent/workflow/graph execution is still required before release.

## License

MIT. See `LICENSE`.
