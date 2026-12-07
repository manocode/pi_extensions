---
name: constraint-no-node-modules-modification
description: Rule against modifying node_modules directory.
timestamp: 2026-12-06T03:07:40.848Z
---
Project constraint updated in `AGENTS.md`: Agents must NEVER modify the `node_modules` directory. Any fixes for core behavior should be addressed in the extension source code by ensuring the data passed to the core conforms to the expected schema.