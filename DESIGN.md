# Technical Specification: pi-extensions Expansion

## 1. Overview
The goal of this expansion is to transform `pi-extensions` from a basic sub-agent and workflow management system into a comprehensive agentic framework. This involves introducing a layered architecture that separates capabilities (tools), reasoning (planning), integration (connectors), governance (identity), insights (observability), and quality assurance (evaluation).

### Architecture Layers
- **Capability Layer (`packages/tools`)**: Standardized tool registry and execution.
- **Reasoning Layer (`packages/planning`)**: Cognitive strategies for task decomposition and execution.
- **Integration Layer (`packages/connectors`)**: Standardized adapters for external systems.
- **Governance Layer (`packages/identity`)**: Role-based access control and agent identity.
- **Insights Layer (`packages/observability`)**: Telemetry, tracing, and logging.
- **Quality Layer (`packages/evaluation`)**: Benchmarking and LLM-as-a-judge validation.

---

## 2. Proposed Changes

### 2.1 `packages/tools` (The Capability Layer)
**Responsibility**: Provide a centralized registry for tools that can be dynamically discovered and invoked by agents.

#### API Contracts
```typescript
import { TSchema } from 'typebox';
import { Identity } from '@pi-extensions/identity';

export interface Tool<TInput = any, TOutput = any> {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: TSchema;
  execute(input: TInput): Promise<TOutput>;
}

export interface ToolRegistry {
  register(tool: Tool): void;
  getTool(name: string): Tool | undefined;
  listTools(): Tool[];
  executeTool(name: string, args: any, identity?: Identity): Promise<any>;
}
```

### 2.2 `packages/observability` (The Insights Layer)
**Responsibility**: Provide visibility into the internal decision-making process of agents and workflows through tracing and telemetry.

#### API Contracts
```typescript
export interface Span {
  readonly id: string;
  readonly name: string;
  readonly startTime: number;
  endTime?: number;
  readonly attributes: Record<string, any>;
  readonly parentSpanId?: string;
}

export interface TelemetryClient {
  startSpan(name: string, options?: { attributes?: Record<string, any>, parentSpanId?: string }): Span;
  endSpan(span: Span): void;
  recordEvent(span: Span, eventName: string, attributes?: Record<string, any>): void;
  log(message: string, attributes?: Record<string, any>): void;
}
```

### 2.3 `packages/connectors` (The Integration Layer)
**Responsibility**: Decouple tools from the underlying API implementations of external services.

#### API Contracts
```typescript
export abstract class BaseConnector {
  abstract readonly connectorId: string;
  abstract connect(): Promise<void>;
  abstract disconnect(): Promise<void>;
  abstract checkHealth(): Promise<boolean>;
}

export interface ConnectorRegistry {
  register(connector: BaseConnector): void;
  getConnector(id: string): BaseConnector | undefined;
}
```

### 2.4 `packages/planning` (The Reasoning Layer)
**Responsibility**: Implement cognitive architectures (e.g., ReAct, CoT) to separate the "thinking" phase from the "acting" phase.

#### API Contracts
```typescript
export interface PlanStep {
  readonly id: string;
  readonly description: string;
  readonly status: 'pending' | 'in-progress' | 'completed' | 'failed';
  readonly input?: any;
  readonly output?: any;
  readonly startTime?: Date;
  readonly endTime?: Date;
  readonly error?: string;
}

export interface Plan {
  readonly id: string;
  readonly goal: string;
  readonly steps: PlanStep[];
}

export interface Planner {
  createPlan(goal: string): Promise<Plan>;
  updatePlan(planId: string, updates: Partial<Plan>): Promise<Plan>;
}
```

### 2.5 `packages/identity` (The Governance Layer)
**Responsibility**: Manage agent roles and permissions to ensure secure tool and data access.

#### API Contracts
```typescript
export interface Identity {
  readonly id: string;
  readonly name: string;
  readonly roles: string[];
  readonly attributes: Record<string, any>;
}

export interface IdentityManager {
  getIdentity(id: string): Identity | undefined;
  hasRole(identityId: string, role: string): boolean;
  hasPermission(id: string, permission: string): boolean;
  authorize(identityId: string, requiredRole: string): boolean;
  assignRole(id: string, role: string): void;
  removeRole(id: string, role: string): void;
}
```

### 2.6 `packages/evaluation` (The Quality Layer)
**Responsibility**: Measure the performance and reliability of agents using Golden Datasets and LLM-based evaluation.

#### API Contracts
```typescript
export interface EvaluationResult {
  readonly score: number; // 0 to 1
  readonly feedback: string;
  readonly passed: boolean;
  readonly metrics: Record<string, number>;
}

export interface Evaluator {
  evaluate(output: any, expected: any, input?: any): Promise<EvaluationResult>;
}
```

---

## 3. Integration with Existing Packages

### 3.1 `packages/subagents`
- **Tool Integration**: `SubAgentExecutor` will use `ToolRegistry` to inject available tools into the sub-agent's prompt and handle tool execution.
- **Reasoning Integration**: Implement a `PlanningSubAgent` that uses `Planner` to decompose complex tasks before execution.
- **Governance Integration**: `SubAgentService` will check `IdentityManager` before allowing a sub-agent to call a specific tool.
- **Observability Integration**: Wrap `SubAgentExecutor.execute` in a `Span` to trace agentic loops.

### 3.2 `packages/workflows`
- **Observability Integration**: Every workflow step will be tracked as a `Span` in a larger `Trace`.
- **Planning Integration**: Workflows can be dynamically generated using a `Planner` instead of being static YAML definitions.
- **Evaluation Integration**: Create a test runner that executes workflows against a `GoldenDataset` and uses `Evaluator` to verify results.

### 3.3 `packages/memory`
- **Observability Integration**: Trace memory reads/writes to analyze memory usage patterns and retrieval efficiency.

---

## 4. Impact Analysis

### 4.1 Risks & Mitigation
- **Complexity Overhead**: Adding 6 new packages increases project complexity. *Mitigation*: Follow the phased roadmap (Phase 1: Tools & Observability).
- **Performance Bottlenecks**: Synchronous telemetry could slow down agents. *Mitigation*: Implement `TelemetryClient` as an asynchronous, non-blocking event emitter.
- **Dependency Bloat**: Connectors will bring in many external SDKs. *Mitigation*: Keep `packages/connectors` lightweight and use optional peer dependencies or dynamic imports.

### 4.2 Consistency with `pi-mono`
- All new packages will use `NodeNext` module resolution.
- Strict TypeScript typing will be maintained.
- Packages will be structured with `src/domain`, `src/application`, and `src/infrastructure` to maintain architectural consistency.

---

## 5. Domain Type Consolidation & Refactoring

To ensure a single source of truth and eliminate type duplication across the monorepo, the following refactoring rules are applied:

### 5.1 Consolidation Strategy
In every package, all domain interfaces and types must be consolidated into a single file: `src/domain/types.ts` (or `src/domain/index.ts` if it's the primary entry point for the domain).

### 5.2 Required Cleanup
- **`packages/observability`**: Merge `src/domain/telemetry.ts` into `src/domain/types.ts`. Delete `src/domain/telemetry.ts`.
- **`packages/identity`**: Merge `src/domain/identity.ts` into `src/domain/types.ts`. Delete `src/domain/identity.ts`.
- **`packages/tools`**: Merge `src/domain/tool.ts` into `src/domain/types.ts`. Delete `src/domain/tool.ts`.
- **`packages/planning`**: Consolidate all planning types (Plan, PlanStep, Planner) into `src/domain/types.ts`.

### 5.3 Interface Alignment
- **Planning**: Restore the `updatePlan` method and detailed `PlanStep` structure as defined in Section 2.4.
- **Evaluation**: Restore the input parameter in `Evaluator.evaluate` and include `metrics` in `EvaluationResult` as defined in Section 2.6.
- **Tools**: Standardize the `DefaultToolRegistry` implementation in `src/infrastructure` to fully match the `ToolRegistry` contract in Section 2.1, including `identity` support.
- **Identity**: Unify `Identity` and `IdentityManager` to provide a consistent governance model across the monorepo.
