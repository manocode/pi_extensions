# Implementation Plan: pi-extensions Expansion

This document translates the `DESIGN.md` into a sequenced, atomic implementation roadmap to transform `pi-extensions` into a comprehensive agentic framework.

## Phase 1: Foundation (Tools & Observability)
**Goal**: Establish the capability and insights layers to allow tools to be managed and agentic loops to be traced.

| Task | Description | Expected Outcome | Mapping |
| :--- | :--- | :--- | :--- |
| **1.1** | **Setup `packages/tools`** | A functional tool registry where tools can be registered, listed, and executed. | `packages/tools` |
| | - Initialize package structure (`package.json`, `tsconfig.json`). | Package ready for development. | |
| | - Define `Tool` and `ToolRegistry` interfaces in `src/domain/types.ts`. | Strong typing for tool contracts. | |
| | - Implement `DefaultToolRegistry` in `src/infrastructure/DefaultToolRegistry.ts`. | Concrete implementation of the registry. | |
| | - Add unit tests in `test/tool-registry.test.ts`. | Verified registry functionality. | |
| **1.2** | **Setup `packages/observability`** | A telemetry system capable of logging and tracing execution spans. | `packages/observability` |
| | - Initialize package structure (`package.json`, `tsconfig.json`). | Package ready for development. | |
| | - Define `TelemetryClient` and `Span` interfaces in `src/domain/types.ts`. | Strong typing for telemetry contracts. | |
| | - Implement `ConsoleTelemetryClient` in `src/infrastructure/ConsoleTelemetryClient.ts`. | Basic console-based tracing implementation. | |
| | - Add unit tests in `test/telemetry.test.ts`. | Verified telemetry functionality. | |
| **1.3** | **Basic Observability Integration** | Sub-agents and workflows emitting telemetry spans for visibility. | `packages/subagents`, `packages/workflows` |
| | - Add `packages/observability` as dependency to existing packages. | Dependency graph updated. | |
| | - Wrap `SubAgentExecutor.execute` in a `Span`. | Traced agentic loops. | |
| | - Wrap workflow step execution in `packages/workflows` in a `Span`. | Traced workflow execution. | |

## Phase 2: Integration & Governance (Connectors & Identity)
**Goal**: Decouple tools from external APIs and implement secure access control.

| Task | Description | Expected Outcome | Mapping |
| :--- | :--- | :--- | :--- |
| **2.1** | **Setup `packages/connectors`** | A standardized way to manage external service adapters. | `packages/connectors` |
| | - Initialize package structure. | Package ready for development. | |
| | - Define `BaseConnector` and `ConnectorRegistry` in `src/domain/types.ts`. | Standardized connector contracts. | |
| | - Implement `DefaultConnectorRegistry` and a sample `HttpConnector`. | Working connector registry and HTTP adapter. | |
| | - Add unit tests. | Verified connector functionality. | |
| **2.2** | **Setup `packages/identity`** | A governance layer for agent identity and RBAC. | `packages/identity` |
| | - Initialize package structure. | Package ready for development. | |
| | - Define `Identity` and `IdentityManager` in `src/domain/types.ts`. | Standardized identity contracts. | |
| | - Implement `SimpleIdentityManager` (RBAC) in `src/infrastructure/SimpleIdentityManager.ts`. | Working permission checking system. | |
| | - Add unit tests. | Verified authorization functionality. | |
| **2.3** | **Governance & Connector Integration** | Tools utilizing connectors and sub-agents respecting identity permissions. | `packages/subagents`, `packages/tools` |
| | - Integrate `IdentityManager` into `SubAgentService` to authorize tool calls. | Secure tool execution. | |
| | - Allow `Tool` implementations to utilize `Connector` instances from the registry. | Decoupled tool logic from API details. | |

## Phase 3: Reasoning & Quality (Planning & Evaluation)
**Goal**: Implement advanced cognitive strategies and a validation framework for agent performance.

| Task | Description | Expected Outcome | Mapping |
| :--- | :--- | :--- | :--- |
| **3.1** | **Setup `packages/planning`** | A reasoning layer for task decomposition. | `packages/planning` |
| | - Initialize package structure. | Package ready for development. | |
| | - Define `PlanStep`, `Plan`, and `Planner` in `src/domain/types.ts`. | Standardized planning contracts. | |
| | - Implement a basic `ReActPlanner` in `src/infrastructure/ReActPlanner.ts`. | Working cognitive strategy implementation. | |
| | - Add unit tests. | Verified planning functionality. | |
| **3.2** | **Setup `packages/evaluation`** | A quality layer for benchmarking agent results. | `packages/evaluation` |
| | - Initialize package structure. | Package ready for development. | |
| | - Define `EvaluationResult` and `Evaluator` in `src/domain/types.ts`. | Standardized evaluation contracts. | |
| | - Implement `LLMEvaluator` (mock/basic) in `src/infrastructure/LLMEvaluator.ts`. | Working LLM-as-a-judge evaluator. | |
| | - Add unit tests. | Verified evaluation functionality. | |
| **3.3** | **Reasoning & Quality Integration** | Agentic flows using planning and verified by evaluators. | `packages/subagents`, `packages/workflows` |
| | - Implement `PlanningSubAgent` in `packages/subagents` using `Planner`. | Agents capable of complex task decomposition. | |
| | - Enable dynamic workflow generation in `packages/workflows` using `Planner`. | Flexible, goal-oriented workflows. | |
| | - Create an evaluation runner that tests workflows against golden datasets. | Quantifiable quality metrics for workflows. | |

## Phase 4: Refinement & Optimization
**Goal**: Polish the system, optimize performance, and finalize documentation.

| Task | Description | Expected Outcome | Mapping |
| :--- | :--- | :--- | :--- |
| **4.1** | **Observability Enhancement** | Deep visibility into memory and non-blocking telemetry. | `packages/memory`, `packages/observability` |
| | - Implement tracing for `packages/memory` (reads/writes). | Analysis of memory usage patterns. | |
| | - Implement asynchronous, non-blocking `TelemetryClient`. | Zero-overhead telemetry in production. | |
| **4.2** | **Documentation & Validation** | A complete, documented, and validated framework. | All packages |
| | - Update overall project documentation and READMEs. | Clear onboarding and usage guides. | |
| | - Perform comprehensive end-to-end validation of the agentic flow. | System stability and correctness verified. | |
