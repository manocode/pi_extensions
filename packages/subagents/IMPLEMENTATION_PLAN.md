# Implementation Plan: Refactoring `packages/subagents` to Layered Architecture

This plan outlines the steps to move "flat files" in `packages/subagents/src` into the established layered architecture (Application and Infrastructure).

## Goals
- Eliminate flat files in `src/` root.
- Organize logic into `src/application/` and `src/infrastructure/`.
- Maintain existing public API via `src/index.ts`.

## Task Checklist

### Phase 1: File Migration
- [ ] Move `src/handlers.ts` $\rightarrow$ `src/application/sub-agent-handlers.ts`
- [ ] Move `src/commands.ts` $\rightarrow$ `src/application/sub-agent-commands.ts`
- [ ] Move `src/tools.ts` $\rightarrow$ `src/application/sub-agent-tools.ts`
- [ ] Move `src/subagent.ts` $\rightarrow$ `src/infrastructure/sub-agent-factory.ts`
- [ ] Move `src/message-renderer.ts` $\rightarrow$ `src/infrastructure/sub-agent-message-renderer.ts`

### Phase 2: Import Fixes
- [ ] Update internal imports in `src/application/sub-agent-handlers.ts`
- [ ] Update internal imports in `src/application/sub-agent-commands.ts`
- [ ] Update internal imports in `src/application/sub-agent-tools.ts`
- [ ] Update internal imports in `src/infrastructure/sub-agent-factory.ts`
- [ ] Update internal imports in `src/infrastructure/sub-agent-message-renderer.ts`
- [ ] Update imports in `src/index.ts` to point to the new layered paths.

### Phase 3: Verification
- [ ] Run `npm run build -w @earendil-works/pi-subagents` to verify type safety and build.
- [ ] Run existing tests in `packages/subagents/tests/smoketests` to ensure no regressions.

## Mapping & Expected Outcomes

| Task | Target File | Expected Outcome |
| :--- | :--- | :--- |
| Move Handlers | `src/application/sub-agent-handlers.ts` | Logic moved to application layer. |
| Move Commands | `src/application/sub-agent-commands.ts` | Command config moved to application layer. |
| Move Tools | `src/application/sub-agent-tools.ts` | Tool definitions moved to application layer. |
| Move Factory | `src/infrastructure/sub-agent-factory.ts` | Composition root moved to infrastructure layer. |
| Move Renderer | `src/infrastructure/sub-agent-message-renderer.ts` | Rendering logic moved to infrastructure layer. |
| Update Index | `src/index.ts` | Entry point correctly imports from new locations. |
| Build | `dist/` | Successful compilation without errors. |
| Tests | `tests/` | All smoke tests pass. |
