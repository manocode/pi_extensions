# Technical Specification: Refactoring `packages/subagents` to Layered Architecture

> **Status:** Implemented. See the root `README.md` and `docs/CODE_REVIEW_AND_REMEDIATION.md` for the current API and remaining work.

## 1. Overview
The goal of this refactor is to eliminate "flat files" in the `packages/subagents/src` directory and relocate their logic into the existing layered architecture (Domain, Application, Infrastructure). This ensures consistency with other packages in the `pi-extensions` monorepo and improves the separation of concerns.

## 2. Proposed Changes

### 2.1 Application Layer (`src/application/`)
The Application layer will now house the orchestration logic that bridges the Pi extension API with the sub-agent domain services.

- **`sub-agent-handlers.ts`** (formerly `handlers.ts`): 
    - Contains logic for handling UI commands (`SubagentCommandHandler`) and intercepting user input (`InputHandler`).
    - Orchestrates the call to `SubAgentService` and manages UI updates via `ctx.ui`.
- **`sub-agent-commands.ts`** (formerly `commands.ts`): 
    - Defines the configuration and mapping for Pi commands that trigger sub-agents.
- **`sub-agent-tools.ts`** (formerly `tools.ts`): 
    - Defines the `subagent` and `list_subagents` tools using `defineTool`, acting as the primary entry point for the main agent to interact with sub-agents.

### 2.2 Infrastructure Layer (`src/infrastructure/`)
The Infrastructure layer will house concrete implementations and wiring logic.

- **`sub-agent-factory.ts`** (formerly `subagent.ts`): 
    - Acts as the Composition Root for the sub-agent package.
    - Responsible for instantiating `FileSubAgentRepository` and `PiSubAgentExecutor` and wiring them into the `SubAgentService`.
    - Provides `createSubAgentService`; callers own the service lifecycle and must call `dispose()`.
- **`sub-agent-message-renderer.ts`** (formerly `message-renderer.ts`): 
    - Contains the TUI components and rendering logic for displaying sub-agent responses in the Pi interface.

### 2.3 Entry Point & Utilities
- **`src/index.ts`**: Updated to import from the new layered paths. It remains the public entry point that registers tools, commands, and renderers with the `ExtensionAPI`.
- **`src/utils.ts`**: Remains as a utility file for shared helper functions (e.g., `findProjectRoot`), as these are cross-cutting and not layer-specific.

## 3. File Migration Mapping

| Original File | New Location | Layer |
| :--- | :--- | :--- |
| `src/handlers.ts` | `src/application/sub-agent-handlers.ts` | Application |
| `src/commands.ts` | `src/application/sub-agent-commands.ts` | Application |
| `src/tools.ts` | `src/application/sub-agent-tools.ts` | Application |
| `src/subagent.ts` | `src/infrastructure/sub-agent-factory.ts` | Infrastructure |
| `src/message-renderer.ts` | `src/infrastructure/sub-agent-message-renderer.ts` | Infrastructure |

## 4. API Contracts
No changes are required to the existing TypeScript interfaces in `src/domain/`. The refactor is purely structural.

## 5. Impact Analysis
- **Breaking Changes**: Internal import paths within `packages/subagents` will change.
- **Public API**: No impact. `src/index.ts` will maintain the same exports and initialization logic.
- **Maintainability**: High improvement. Logic is now categorized by responsibility, making it easier to locate and modify.
- **Consistency**: Aligns `packages/subagents` with the patterns used in `packages/memory`, `packages/observability`, and `packages/workflows`.
