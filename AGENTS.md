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
- `apps/`: Contains top-level applications.
- `packages/`: Contains shared libraries and extensions.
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

## Constraints
- Do not modify `package-lock.json` manually.
- Ensure new packages are added to the `workspaces` array in the root `package.json` if necessary (though `packages/*` already covers most cases).
- Maintain consistency with existing extension patterns found in the `packages/` directory.
