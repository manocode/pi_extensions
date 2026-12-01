---
name: extension-architecture
description: Technical blueprints for building robust Pi extensions using Onion Architecture and the Pi SDK.
---

# Extension Architecture Blueprint

## 1. Onion Architecture (Layering)
Decouple core logic from the SDK and filesystem to ensure testability and flexibility.
- **Domain**: Entities and Interfaces (e.g., `ISubAgentRepository`, `SubAgent` entity). No dependencies on other layers.
- **Application**: Orchestration and Use Cases (e.g., `SubAgentService`). Depends only on Domain.
- **Infrastructure**: Concrete implementations (e.g., `FileSubAgentRepository`, `PiSubAgentExecutor`). Implements Domain interfaces.
- **Interface**: Pi Extension registration (`pi.registerTool`). Bridges Pi SDK to the Application layer.

## 2. SDK Session Isolation
When a tool needs to perform a task as a separate persona or in a clean state:
- Use `createAgentSession({ cwd })` to create an isolated `AgentSession`.
- **Always** call `session.dispose()` in a `finally` block to prevent memory leaks.

## 3. Context Propagation
Ensure isolated sessions use the same AI configuration as the main agent:
- Extract the current model from the tool's `ctx` object (e.g., `ctx.model` or `ctx.modelId`).
- Pass this model ID into `createAgentSession({ model: currentModel })`.

## 4. Resource Discovery
- Use the `cwd` passed in `ctx` or `process.cwd()` to resolve project-local resources.
- Path pattern: `join(cwd, ".pi", "resource-name")`.
