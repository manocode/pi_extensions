---
name: bug-fix-subagent-ansi-crash
description: >-
  Resolution of a crash caused by passing objects to stripAnsi in subagents
  extension.
timestamp: 2026-12-06T03:07:40.848Z
---
Fixed a crash in Pi caused by a TypeError in `stripAnsi`. The root cause was in `packages/subagents/src/tools.ts` where the `subagent` tool passed an event object `{ type, message }` directly into the `text` field of the `_onUpdate` content block. This caused the TUI rendering logic to fail. The fix was to extract `event.message` before passing it to the core.