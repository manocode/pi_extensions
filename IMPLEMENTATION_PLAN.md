# Implementation Plan: pi-extensions Expansion

This plan translates the technical design for the agentic framework expansion into actionable steps. The implementation is phased to ensure stability, starting with the foundation (Observability & Tools) and ending with advanced reasoning and quality assurance.

## Phase 1: Core Infrastructure & Observability
*Goal: Establish the foundation for tracking and capability management.*

- [ ] **Create `packages/observability`**
    - [ ] Define `TelemetryClient` and `Span` interfaces in `src/domain/telemetry.ts`.
    - [ ] Implement a basic `ConsoleTelemetryClient` in `src/infrastructure/console-telemetry.ts`.
    - [ ] Setup `package.json` and `tsconfig.json` (NodeNext, composite: true).
    - **Outcome**: Ability to trace agent operations via console logs.
- [ ] **Create `packages/tools`**
    - [ ] Define `Tool` and `ToolRegistry` interfaces in `src/domain/tool.ts`.
    - [ ] Implement `ToolRegistry` in `src/application/tool-registry.ts`.
    - [ ] Setup `package.json` and `tsconfig.json`.
    - **Outcome**: A centralized system to register and execute tools.

## Phase 2: Integration & Governance
*Goal: Decouple external systems and implement secure access control.*

- [ ] **Create `packages/connectors`**
    - [ ] Define `BaseConnector` and `ConnectorRegistry` in `src/domain/connector.ts`.
    - [ ] Implement `ConnectorRegistry` in `src/application/connector-registry.ts`.
    - [ ] Setup `package.json` and `tsconfig.json`.
    - **Outcome**: Standardized way to manage external service connections.
- [ ] **Create `packages/identity`**
    - [ ] Define `Identity` and `IdentityManager` in `src/domain/identity.ts`.
    - [ ] Implement `IdentityManager` in `src/application/identity-manager.ts`.
    - [ ] Setup `package.json` and `tsconfig.json`.
    - **Outcome**: Role-based access control for agents and tools.

## Phase 3: Reasoning & Quality
*Goal: Introduce cognitive strategies and performance measurement.*

- [ ] **Create `packages/planning`**
    - [ ] Define `PlanStep`, `Plan`, and `Planner` in `src/domain/plan.ts`.
    - [ ] Implement a base `Planner` implementation in `src/application/basic-planner.ts`.
    - [ ] Setup `package.json` and `tsconfig.json`.
    - **Outcome**: Capability to decompose goals into sequenced steps.
- [ ] **Create `packages/evaluation`**
    - [ ] Define `EvaluationResult` and `Evaluator` in `src/domain/evaluation.ts`.
    - [ ] Implement a basic `Evaluator` in `src/application/llm-evaluator.ts`.
    - [ ] Setup `package.json` and `tsconfig.json`.
    - **Outcome**: Ability to benchmark agent outputs against golden datasets.

## Phase 4: System-wide Integration
*Goal: Wire new layers into existing `pi-extensions` packages.*

- [ ] **Update `packages/subagents`**
    - [ ] Integrate `ToolRegistry` into `SubAgentExecutor` for tool discovery and invocation.
    - [ ] Integrate `IdentityManager` into `SubAgentService` for tool authorization.
    - [ ] Instrument `SubAgentExecutor.execute` with `packages/observability` spans.
    - [ ] Implement `PlanningSubAgent` using the `Planner` from `packages/planning`.
    - **Outcome**: Sub-agents become governed, observable, and capable of planning.
- [ ] **Update `packages/workflows`**
    - [ ] Instrument workflow steps with `packages/observability` spans.
    - [ ] Implement dynamic workflow generation using `packages/planning`.
    - [ ] Create a test runner that uses `packages/evaluation` to verify workflow results.
    - **Outcome**: Workflows become observable and evaluatable.
- [ ] **Update `packages/memory`**
    - [ ] Instrument memory read/write operations with `packages/observability` spans.
    - **Outcome**: Insights into memory usage and retrieval efficiency.

## Final Verification
- [ ] **Build All**: Execute `npm run build` to ensure no type errors across the monorepo.
- [ ] **Integration Test**: Implement a test case where a `PlanningSubAgent` uses a `Tool` via a `Connector`, authorized by `IdentityManager`, and traced by `Observability`.
- [ ] **Evaluation Run**: Run a sample workflow through the `Evaluator`.
