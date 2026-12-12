# Implementation Plan: `graphs` Package

This document outlines the atomic steps required to implement the `graphs` package for non-linear task orchestration.

## Phase 1: Package Infrastructure
- [ ] **1.1 Create Package Directory Structure**
    - Create `packages/graphs/src/domain`, `packages/graphs/src/application`.
    - Create `packages/graphs/tsconfig.json` (extending root config).
- [ ] **1.2 Initialize `package.json`**
    - Define name: `@pi-extensions/graphs`.
    - Add dependencies: `@pi-extensions/subagents`, `@pi-extensions/workflows`, `js-yaml`.
- [ ] **1.3 Workspace Registration**
    - Ensure `packages/graphs` is recognized by the root workspace.

## Phase 2: Domain & Type Definitions
- [ ] **2.1 Define Core Types**
    - Create `packages/graphs/src/domain/types.ts`.
    - Implement `GraphDefinition`, `GraphNode`, `GraphEdge`, and `GraphContext` interfaces as specified in `DESIGN.md`.

## Phase 3: Graph Loading Logic
- [ ] **3.1 Implement Graph Loader**
    - Create `packages/graphs/src/application/graph-loader.ts`.
    - Implement logic to locate `.pi/graphs/{graph-name}/GRAPH.yaml`.
    - Use `js-yaml` to parse the YAML file into a `GraphDefinition` object.
    - Add validation to ensure `initialNode` exists in `nodes`.

## Phase 4: Graph Engine Implementation
- [ ] **4.1 Implement `GraphEngine` Skeleton**
    - Create `packages/graphs/src/application/graph-engine.ts`.
    - Implement constructor with Pi context and telemetry.
- [ ] **4.2 Implement Execution Loop**
    - Implement `execute(graphName: string, input: string, ...)` method.
    - Initialize `GraphContext` with input and `iterationCount: 0`.
    - Implement the main while-loop for node traversal.
    - Implement `MAX_ITERATIONS` safeguard to prevent infinite loops.
- [ ] **4.3 Implement Edge Evaluation**
    - Implement logic to find all edges where `from === currentNodeId`.
    - Implement condition evaluation for edges to determine the next `to` node.

## Phase 5: Node Execution Handlers
- [ ] **5.1 Implement `subagent` Node Handler**
    - Integrate with `@pi-extensions/subagents` to execute a specialized agent.
    - Store result in `GraphContext.outputs[nodeId]`.
- [ ] **5.2 Implement `workflow` Node Handler**
    - Integrate with `@pi-extensions/workflows` to run a predefined workflow.
    - Store result in `GraphContext.outputs[nodeId]`.
- [ ] **5.3 Implement `condition` Node Handler**
    - Evaluate the node's `condition` expression against the current `GraphContext`.
    - Return a boolean to guide the engine's traversal.
- [ ] **5.4 Implement `output` Node Handler**
    - Terminate execution and return the final result/context.

## Phase 6: Pi Integration
- [ ] **6.1 Implement Command Registration**
    - In `packages/graphs/src/index.ts`, implement logic to scan `.pi/graphs/` and register `/graph:{name}` commands.
- [ ] **6.2 Implement `graph_run` Tool**
    - Create a Pi tool that allows agents to execute a graph by name with a given input.
- [ ] **6.3 Implement UI Feedback**
    - Use `ctx.ui` within `GraphEngine` to report the current executing node to the user in real-time.

## Phase 7: Verification & Testing
- [ ] **7.1 Create Test Graphs**
    - Define a simple DAG graph in `.pi/graphs/test-dag/GRAPH.yaml`.
    - Define a cyclic graph with a condition in `.pi/graphs/test-cycle/GRAPH.yaml`.
- [ ] **7.2 End-to-End Validation**
    - Execute graphs via commands and tools.
    - Verify `MAX_ITERATIONS` is triggered for infinite loops.
    - Verify output correctness.

## Mapping Summary

| Task | Package | File |
| :--- | :--- | :--- |
| Infrastructure | `graphs` | `package.json`, `tsconfig.json` |
| Domain Types | `graphs` | `src/domain/types.ts` |
| Loader | `graphs` | `src/application/graph-loader.ts` |
| Engine Core | `graphs` | `src/application/graph-engine.ts` |
| Integration | `graphs` | `src/index.ts` |
