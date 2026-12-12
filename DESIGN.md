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
export interface Tool<TArgs = any, TResult = any> {
  readonly name: string;
  readonly description: string;
  readonly schema: object; // JSON Schema for TArgs
  execute(args: TArgs): Promise<TResult>;
}

export interface ToolRegistry {
  register(tool: Tool): void;
  getTool(name: string): Tool | undefined;
  listTools(): Tool[];
  executeTool(name: string, args: any): Promise<any>;
}
```

### 2.2 `packages/observability` (The Insights Layer)
**Responsibility**: Provide visibility into the internal decision-making process of agents and workflows through tracing and telemetry.

#### API Contracts
```typescript
export interface TelemetryClient {
  log(level: 'info' | 'warn' | 'error', message: string, context?: any): void;
  startSpan(name: string, parentSpanId?: string): Span;
}

export interface Span {
  readonly id: string;
  addAttribute(key: string, value: any): void;
  addEvent(name: string, attributes?: any): void;
  end(): void;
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
  readonly action: string;
  readonly args: any;
  readonly expectedOutcome: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
}

export interface Plan {
  readonly goal: string;
  readonly steps: PlanStep[];
}

export interface Planner {
  plan(goal: string, context: any): Promise<Plan>;
  updatePlan(plan: Plan, feedback: any): Promise<Plan>;
}
```

### 2.5 `packages/identity` (The Governance Layer)
**Responsibility**: Manage agent roles and permissions to ensure secure tool and data access.

#### API Contracts
```typescript
export interface Identity {
  readonly id: string;
  readonly role: string;
  readonly permissions: string[];
}

export interface IdentityManager {
  getIdentity(agentId: string): Promise<Identity>;
  authorize(agentId: string, permission: string): Promise<boolean>;
}
```

### 2.6 `packages/evaluation` (The Quality Layer)
**Responsibility**: Measure the performance and reliability of agents using Golden Datasets and LLM-based evaluation.

#### API Contracts
```typescript
export interface EvaluationResult {
  readonly score: number; // 0 to 1
  readonly reasoning: string;
  readonly metrics: Record<string, any>;
}

export interface Evaluator {
  evaluate(input: any, output: any, reference: any): Promise<EvaluationResult>;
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
