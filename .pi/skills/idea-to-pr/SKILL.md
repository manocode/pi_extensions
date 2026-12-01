---
name: idea-to-pr
description: Guides the agent through the complete workflow of turning a feature idea into a reviewed pull request in the pi-extensions monorepo. Use when starting new extensions or adding features to existing ones.
---

# Idea to PR Workflow

This skill provides a structured process for implementing new capabilities within the `pi-extensions` monorepo. Follow these phases sequentially to ensure high quality and consistency.

## Phase 1: Idea & Discovery
1. **Analyze the Request**: Clearly define the goal of the extension or feature.
2. **Check for Duplicates**: Search the `packages/` directory and [pi.dev/packages](https://pi.dev/packages) to ensure the functionality does not already exist.
3. **Define Scope**: Document the expected inputs, outputs, and the specific problem it solves.

## Phase 2: Planning & Design
1. **Architectural Decision**: 
    - If it's a new standalone capability $\rightarrow$ create a new package in `packages/`.
    - If it's an enhancement $\rightarrow$ identify the existing package.
    - **Reference**: Use the `extension-architecture` skill for layering guidance.
2. **API Design**: Define the TypeScript interfaces. Ensure it integrates well with the Pi SDK.
3. **Security Check**: If the tool requires API keys or credentials, ensure it uses a secure credential API (e.g., `@jmcombs/pi-1password`) and never hardcodes secrets.

## Phase 3: Implementation
1. **Scaffolding**: 
    - For new packages: Create `packages/<package-name>/package.json` with the `pi-package` keyword.
    - Ensure `tsconfig.json` is inherited correctly.
2. **Coding**: 
    - Use strict TypeScript.
    - Follow `NodeNext` module resolution.
    - Implement the logic, keeping it modular and testable.
    - **Expert Personas**: If implementing specialized agents, follow the `expert-agent-pattern` skill.
3. **Standards**: Maintain consistency with other packages in the monorepo.

## Phase 4: Local Verification
1. **Smoke Testing**: 
    - **Rapid Iteration**: Add the extension source path to the `extensions` array in `.pi/settings.json` to load it directly from the `packages/` directory.
    - **Distribution Test**: Copy the built extension to a local project's `.pi/extensions/` folder to verify the distribution layout.
    - Use the extension interactively in a Pi session to verify behavior.
2. **Type Check**: Run `npm run build` or `tsc` to ensure there are no type errors.
3. **Package Validation**: Run `npm pack --dry-run` inside the package directory to verify the distribution layout.

## Phase 5: Submission
1. **Commit**: Use Conventional Commits (e.g., `feat(extension-name): description`).
2. **PR Creation**: 
    - Open a PR with a clear title and detailed description.
    - Include a "How to Test" section in the PR description.
3. **Quality Gate**: Address feedback from CI and reviewers.

## Design Patterns & Tips
- **Isolated Sessions**: When creating tools that act as "experts" or "sub-agents", use `createAgentSession({ cwd })` from the SDK to ensure a clean state and a specific working directory.
- **Resource Definition**: For project-local configurations (e.g., personas, custom instructions), use YAML frontmatter (similar to Pi skills) for consistent metadata extraction.
- **Rapid Testing**: Instead of copying files, use the `extensions` array in `.pi/settings.json` to point directly to the source files in `packages/` for instant feedback during development.
- **Architecture**: For complex extensions, apply an Onion Architecture (Domain $\rightarrow$ Application $\rightarrow$ Infrastructure) to keep the core logic independent of the Pi SDK and filesystem.
