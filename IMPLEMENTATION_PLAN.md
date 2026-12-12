# Implementation Plan: pi-extensions Expansion

This plan outlines the sequenced steps to transform `pi-extensions` into a comprehensive agentic framework, based on the `DESIGN.md` specification.

## Execution Strategy
The implementation follows a "bottom-up" approach:
1. **Consolidation**: Cleanup and standardization of domain types.
2. **Contract Alignment**: Ensuring all interfaces match the technical specification.
3. **Infrastructure**: Implementing the concrete providers for each layer.
4. **Integration**: Wiring the layers into the existing `subagents`, `workflows`, and `memory` packages.

---

## Phase 1: Domain Type Consolidation & Cleanup
**Goal**: Eliminate type duplication and establish `src/domain/types.ts` as the single source of truth for each package.

- [ ] **Observability Consolidation**
    - Move all interfaces from `packages/observability/src/domain/telemetry.ts` to `packages/observability/src/domain/types.ts`.
    - Delete `packages/observability/src/domain/telemetry.ts`.
- [ ] **Identity Consolidation**
    - Move all interfaces from `packages/identity/src/domain/identity.ts` to `packages/identity/src/domain/types.ts`.
    - Delete `packages/identity/src/domain/identity.ts`.
- [ ] **Tools Consolidation**
    - Move all interfaces from `packages/tools/src/domain/tool.ts` to `packages/tools/src/domain/types.ts`.
    - Delete `packages/tools/src/domain/tool.ts`.
- [ ] **Planning Consolidation**
    - Consolidate all planning-related types (`Plan`, `PlanStep`, `Planner`) into `packages/planning/src/domain/types.ts`.

---

## Phase 2: Interface Alignment (Domain Layer)
**Goal**: Update domain contracts to match the exact specifications in `DESIGN.md`.

- [ ] **Planning Interface Update**
    - Update `PlanStep` in `packages/planning/src/domain/types.ts` to include: `input`, `output`, `startTime`, `endTime`, `error`.
    - Add `updatePlan(planId: string, updates: Partial<Plan>): Promise<Plan>` to the `Planner` interface in `packages/planning/src/domain/types.ts`.
- [ ] **Evaluation Interface Update**
    - Update `EvaluationResult` in `packages/evaluation/src/domain/types.ts` to include `metrics: Record<string, number>`.
    - Update `Evaluator.evaluate` in `packages/evaluation/src/domain/types.ts` to accept an optional `input: any` parameter.
- [ ] **Tools Interface Update**
    - Standardize `Tool` and `ToolRegistry` in `packages/tools/src/domain/types.ts`.
    - Update `ToolRegistry.executeTool` to include an optional `identity?: Identity` parameter.
- [ ] **Identity Interface Update**
    - Update `Identity` in `packages/identity/src/domain/types.ts` to include `roles: string[]` and `attributes: Record<string, any>`.
    - Update `IdentityManager` in `packages/identity/src/domain/types.ts` to include `hasPermission`, `assignRole`, and `removeRole`.
- [ ] **Observability & Connectors Verification**
    - Ensure `Span` and `TelemetryClient` in `packages/observability/src/domain/types.ts` match Section 2.2 of `DESIGN.md`.
    - Ensure `BaseConnector` and `ConnectorRegistry` in `packages/connectors/src/domain/types.ts` match Section 2.3 of `DESIGN.md`.

---

## Phase 3: Infrastructure Implementation
**Goal**: Implement the concrete logic for the defined interfaces.

- [ ] **Tool Registry Implementation**
    - Update/Implement `DefaultToolRegistry` in `packages/tools/src/infrastructure/` to support `identity`-based execution and registry management.
- [ ] **Identity Manager Implementation**
    - Update/Implement `DefaultIdentityManager` in `packages/identity/src/infrastructure/` to support role and permission management.
- [ ] **Telemetry Client Implementation**
    - Update/Implement `DefaultTelemetryClient` in `packages/observability/src/infrastructure/` to handle non-blocking span and event recording.
- [ ] **Connector Registry Implementation**
    - Implement `DefaultConnectorRegistry` in `packages/connectors/src/infrastructure/`.
- [ ] **Planner Implementation**
    - Implement a basic `DefaultPlanner` in `packages/planning/src/infrastructure/` that supports plan creation and updates.

---

## Phase 4: Cross-Package Integration
**Goal**: Integrate the new layers into the agentic workflow.

- [ ] **SubAgent Integration**
    - Update `SubAgentExecutor` to use `ToolRegistry` for tool discovery and invocation.
    - Implement `PlanningSubAgent` as a specialized sub-agent using the `Planner` interface.
    - Update `SubAgentService` to use `IdentityManager` for validating tool access permissions.
    - Wrap the `SubAgentExecutor.execute` loop in a `TelemetryClient.startSpan` block for observability.
- [ ] **Workflow Integration**
    - Integrate `TelemetryClient` into the workflow engine to track each step as a `Span`.
    - Implement dynamic workflow generation by integrating the `Planner` into the workflow creation process.
    - Create a test runner in `packages/workflows` that executes workflows against a `GoldenDataset` and uses `Evaluator` to score results.
- [ ] **Memory Integration**
    - Wrap memory read/write operations with `TelemetryClient` spans to monitor retrieval efficiency and usage patterns.

---

## Mapping Summary

| Task | Package | Files Affected |
| :--- | :--- | :--- |
| Consolidation | `observability`, `identity`, `tools`, `planning` | `src/domain/types.ts`, `src/domain/*.ts` (deleted) |
| Planning Alignment | `planning` | `src/domain/types.ts` |
| Evaluation Alignment | `evaluation` | `src/domain/types.ts` |
| Tool Alignment | `tools` | `src/domain/types.ts` |
| Identity Alignment | `identity` | `src/domain/types.ts` |
| Infra Implementation | `tools`, `identity`, `observability`, `connectors`, `planning` | `src/infrastructure/*.ts` |
| SubAgent Integration | `subagents` | `src/application/*.ts`, `src/infrastructure/*.ts` |
| Workflow Integration | `workflows` | `src/application/*.ts`, `src/infrastructure/*.ts` |
| Memory Integration | `memory` | `src/application/*.ts` |
