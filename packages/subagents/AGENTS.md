# AGENTS.md - @pi-extensions/subagents

This file provides project-specific context and instructions for AI coding agents working on the `@pi-extensions/subagents` package.

## Package Overview
`@pi-extensions/subagents` is a Pi extension that enables the definition, discovery, and execution of specialized sub-agents within a project. It allows the main agent to delegate complex or specialized tasks to "expert" sub-agents defined in the project's configuration.

## Architecture
The package follows a layered architecture (Onion/Clean Architecture) to decouple business logic from the Pi harness and filesystem.

### 1. Domain Layer (`src/domain/`)
Contains the core business entities and interfaces.
- `sub-agent.ts`: Defines the `SubAgent` entity and its properties.
- `sub-agent-repo.ts`: Interface for retrieving sub-agent definitions.
- `sub-agent-executor.ts`: Interface for executing a sub-agent's task.
- `discovery-report.ts`: Defines `DiscoveryReport` and `ValidationResult` interfaces for the discovery phase.

### 2. Application Layer (`src/application/`)
Contains the use cases and service orchestration.
- `sub-agent-service.ts`: The primary entry point for application logic. It coordinates between the repository and the executor to list and call sub-agents.
- `discovery-validation-service.ts`: Orchestrates the validation of discovery reports using specialized sub-agents.

### 3. Infrastructure Layer (`src/infrastructure/`)
Contains the concrete implementations of domain interfaces.
- `file-sub-agent-repo.ts`: Implements `SubAgentRepository` by reading sub-agent definition files from the `.pi/subagents` directory.
- `pi-sub-agent-executor.ts`: Implements `SubAgentExecutor` using the Pi harness to spawn and manage sub-agent sessions.

### 4. Extension Entry Point (`src/index.ts`)
Wires everything together and registers the extension with the Pi harness.
- **Tools:** Registers `subagent_call` and `list_subagents`.
- **Slash Commands:** Dynamically registers `/subagent:<handle>` commands based on available sub-agents.
- **Input Handling:** Intercepts `/subagent:` mentions in the input stream.
- **UI:** Registers a custom message renderer for sub-agent responses.

## Discovery Workflow
The package supports a structured discovery process to ensure feature requests are well-defined before design. 
The `DiscoveryValidationService` leverages the `discovery-validator` sub-agent to audit reports against three main criteria:
1. **Goal Clarity**: Is the objective clearly defined and unambiguous?
2. **Duplicate Check**: Is there evidence that the feature is unique or clearly related to existing functionality?
3. **Scope Completeness**: Are the inputs, outputs, and boundaries properly specified?

This ensures a high level of rigor and prevents wasted effort in the subsequent design and implementation phases.

## Development Guidelines

### Adding New Features
- **Core Logic:** If adding a new capability to how sub-agents are managed, start in the `domain` layer (interface) and `application` layer (service).
- **Implementation:** Add the concrete implementation in the `infrastructure` layer.
- **Pi Integration:** Update `src/index.ts` if new tools, commands, or UI elements are needed.

### Testing
- The package currently has a placeholder for tests. When adding tests, ensure you mock the `ExtensionAPI` and filesystem interactions.

## Key Constraints
- **Dependency Management:** Avoid adding heavy dependencies to the domain or application layers.
- **Type Safety:** Use `typebox` for tool parameter definitions to ensure runtime validation within the Pi harness.
- **Module Resolution:** Use `NodeNext` style imports (including `.js` extensions in TS files) to maintain compatibility with the monorepo configuration.
