# AGENTS.md - pi-extensions

This file provides project-specific context and instructions for AI coding agents working on the `pi-extensions` repository.

## Project Overview
`pi-extensions` is a TypeScript monorepo using npm workspaces, containing various extensions and packages.

## Setup & Commands
- **Install Dependencies:** `npm install`
- **Build All:** `npm run build`
- **Test All:** `npm run test`
- **Build Specific Workspace:** `npm run build -w <package-name>`

## Repository Structure
- `apps/`: Reserved for top-level applications.
- `packages/`: Contains shared libraries and extensions.
    - `packages/subagents`: Extension for managing and calling specialized sub-agents.
    - `packages/workflows`: Workflow orchestration for Pi sub-agents.
- `.pi/skills/`: Project-specific skills and guidelines for agents.
- Root `tsconfig.json`: Defines base compiler options for the workspace.

## Coding Standards & Conventions
- **Language:** TypeScript
- **TypeScript Config:**
    - `strict: true`
    - `target: ES2022`
    - `module: NodeNext` / `moduleResolution: NodeNext`
    - `composite: true` (uses Project References)
- **Style:** 
    - Follow strict TypeScript typing.
    - Ensure `declaration` and `declarationMap` are maintained for library packages.
    - Use `NodeNext` module resolution for imports.
    - **pi-mono Integration**: Always use `pi-mono` packages wherever possible and refer to their source code when implementing changes to ensure consistency and reuse.
    - **Class Documentation**: Every class must have a clear, sharp, and concise one-sentence comment above it. Focus on *responsibility* (what it does/why it exists) rather than *identity* (avoid `// The X class`).

## Constraints
- Do not modify `node_modules` directory.
- Do not modify `package-lock.json` manually.
- Ensure new packages are added to the `workspaces` array in the root `package.json` if necessary (though `packages/*` already covers most cases).
- Maintain consistency with existing extension patterns found in the `packages/` directory.
- Do not implement code changes when the user is simply asking a question.

## Project Knowledge & Skills
This repository uses a skills-based architecture to provide specialized instructions to agents.
- **Skills Location:** `.pi/skills/`
- **Usage:** Read the `SKILL.md` in a skill's directory when performing a task that matches its description.
- **Expert Agents:** Some skills define patterns for specialized sub-agents.

## Sub-Agents & Workflows
The project supports specialized sub-agents and orchestrated workflows to handle complex tasks.
- Use the `subagent` tool to delegate tasks to these experts.
- Use the `workflow_run` tool to execute predefined multi-step workflows.
- Implementations are located in `packages/subagents` (management) and `packages/workflows` (orchestration).
