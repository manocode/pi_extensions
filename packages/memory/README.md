# @pi-extensions/memory

A Pi extension that gives agents durable memory: four tools backed by plain markdown files, split into **semantic** (durable knowledge) and **episodic** (a log of what happened).

No database, no index, no embeddings — just files you can read, diff, and edit by hand.

## Install

Workspace-local:

```bash
npm install @pi-extensions/memory -w @pi-extensions/<consumer>
```

Registered in `.pi/settings.json` as a built entrypoint:

```json
{ "extensions": ["../packages/memory/dist/index.js"] }
```

Unlike `agents`, `workflows`, and `graphs`, this package's `package.json` has no `pi` field — it is loaded through the settings list only.

## Tools

| Tool | Parameters | Behaviour |
| --- | --- | --- |
| `save_memory` | `type`, `dto: { name, description, content }` | Creates or overwrites a memory. Returns the stored entry as JSON. |
| `get_memory` | `type`, `name` | Returns the entry as JSON, or the literal string `Memory not found`. |
| `list_memories` | `type` | Returns summaries (name, description, timestamp) — **not** content. |
| `delete_memory` | `type`, `name` | Deletes silently, including when the entry never existed. Returns `Memory deleted successfully`. |

`type` is `'semantic' | 'episodic'`.

## Storage layout

```text
<rootDir>/memory/semantic/<sanitized-name>.md
<rootDir>/memory/episodic/<sanitized-name>.md
```

`rootDir` defaults to what `loadExtensionLayout()` resolves: `<project>/.pi`, or both `<project>/.pi` and `~/.pi/extensions` when `piExtensions.location` is `Global`. A host-level memory therefore lands in `.pi/memory/semantic/…` (or `~/.pi/extensions/memory/semantic/…`). `@pi-extensions/agents` passes one root per scope, so each agent keeps private memory under `<agentsDir>/<agentName>/memory/…`.

Each file is YAML frontmatter plus the raw content body:

```markdown
---
name: design-notes
description: Why the memory store is two flat directories
timestamp: 2025-01-14T09:31:02.114Z
---
Body text, including any `---` lines of its own.
```

Filename is the sanitized `name`; the frontmatter `name` preserves the original.

## Programmatic use

```ts
import { FileSystemMemoryRepository, MemoryService, createMemoryTools } from '@pi-extensions/memory';

const service = new MemoryService(new FileSystemMemoryRepository('/project/.pi'));
await service.saveMemory('semantic', {
    name: 'design-notes',
    description: 'Memory store layout',
    content: 'Two flat directories, one file per memory.',
});
await service.listMemories('semantic');   // summaries only
```

`createMemoryTools(target)` returns the four Pi tool definitions without registering them, which is how `@pi-extensions/agents` composes memories into an agent's session. `target` is either a single `rootDir` string or `{ readBaseDirs, writeBaseDir }`; the latter wraps the layers in `LayeredMemoryRepository`, which writes to the write scope, searches the write scope first, merges `listAll` by name, and deletes from every layer.

## API

| Export | Responsibility |
| --- | --- |
| default export | Pi extension entrypoint; registers the four tools against `options.rootDir`, `options.layout`, or the layout resolved from `.pi/settings.json`. |
| `MemoryExtensionOptions` | `{ rootDir?: string; layout?: ExtensionLayout }`. |
| `MemoryStorageOptions` | `{ readBaseDirs: readonly string[]; writeBaseDir: string }`. |
| `createMemoryTools(target)` | Builds the four `defineTool` definitions for a single root or a layered set of scopes. |
| `MemoryService` | Application service; validates the DTO, picks `SemanticMemory` vs `EpisodicMemory`, wraps each operation in a telemetry span when a `TelemetryClient` is supplied. |
| `FileSystemMemoryRepository` | Implements `MemoryRepository` with atomic writes. |
| `SemanticMemory`, `EpisodicMemory`, `MemoryEntry` | Entities; subclasses of `MemoryEntry` carrying `name`, `description`, `content`, `timestamp`. |
| `MemoryCreateDto`, `MemoryReadDto`, `MemoryListDto` | Transfer objects. |

`MemoryRepository` is the seam: implement `save`, `getByName`, `delete`, `listAll` to back memory with something other than files.

## Reliability properties

These are load-bearing and covered by tests:

- **Name sanitization.** Anything outside `[A-Za-z0-9._-]` collapses to `_`, runs of dots collapse, leading/trailing punctuation is trimmed, and the result is capped at 120 characters. Empty, `.`, and `..` are rejected.
- **Atomic writes.** Content is written to `<file>.<pid>.<uuid>.tmp` and renamed into place. On Windows, where `rename` refuses to overwrite, the destination is removed and the rename retried.
- **Serialized concurrent writes.** A per-file promise queue means eight simultaneous `save`s of the same name produce one valid file, not interleaved garbage.
- **Delimiter-safe content.** Reading uses a non-greedy match on the *first* frontmatter block, so a body containing `---` round-trips.
- **Missing entries are not errors.** `getByName` returns `null`; `delete` is a no-op.

## Tests

```bash
npx vitest run packages/memory
```

6 tests in `tests/fs-memory-repository.test.ts` covering round-tripping, listing, missing entries, name rejection, concurrent writes, and temp-file cleanup.

## Known gaps

- `list_memories` scans and parses every file in the directory; there is no index.
- No search, no similarity, no ranking — retrieval is by exact name.
- Frontmatter `name` and the filename can diverge after a rename-free overwrite via a different sanitized form; `getByName` reads by filename.
- `MemoryService` validates only that `name` and `content` are truthy; `description` is optional and defaults to `''`.

## License

MIT.
