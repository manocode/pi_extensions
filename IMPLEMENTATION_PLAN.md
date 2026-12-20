# Implementation Plan: `graphs` Package

> **Status:** Complete. Kept for historical context. The current schema is documented in `DESIGN.md`.

## Phase 1: Package Infrastructure
- [x] Create `packages/graphs/src/domain` and `packages/graphs/src/application`.
- [x] Create `packages/graphs/tsconfig.json`.
- [x] Define `@pi-extensions/graphs` in `package.json`.
- [x] Register the package through the root `packages/*` workspace.

## Phase 2: Domain & Type Definitions
- [x] Define `GraphDefinition`, `GraphNode`, `GraphEdge`, and `GraphContext`.
- [x] Use a discriminated node union with per-type `config`.

## Phase 3: Graph Loading Logic
- [x] Implement `GraphLoader`.
- [x] Locate `.pi/graphs/{graph-name}/GRAPH.yaml` with traversal-safe path resolution.
- [x] Parse YAML with `js-yaml`.
- [x] Validate node IDs, edge endpoints, required config, and reachable output.

## Phase 4: Graph Engine Implementation
- [x] Implement `GraphEngine`.
- [x] Add the `MAX_ITERATIONS = 50` safeguard.
- [x] Evaluate outgoing edges, including `conditionValue` matching.
- [x] Reject ambiguous unconditional edges.

## Phase 5: Node Execution Handlers
- [x] Implement the `subagent` node through `SubAgentService.callSubAgent`.
- [x] Implement the `workflow` node through `WorkflowEngine.execute`.
- [x] Implement the `condition` node without `eval`.
- [x] Implement the `output` node as the terminal result.

## Phase 6: Pi Integration
- [x] Register `/graph:{name}` commands discovered from `.pi/graphs/`.
- [x] Register the `graph_run` tool.
- [x] Report node progress through `ctx.ui`.

## Phase 7: Verification & Testing
- [x] Add `.pi/graphs/test-dag` and `.pi/graphs/test-cycle`.
- [x] Add loader, engine, schema, and cycle tests.
- [x] Validate the tracked graph definitions with the built package.
