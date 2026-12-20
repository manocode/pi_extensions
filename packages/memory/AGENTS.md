# AGENTS.md — @pi-extensions/memory

Package-local working rules. The root [`AGENTS.md`](../../AGENTS.md) also applies.

## What this package is

Both a library and a Pi extension. `src/index.ts` default-exports the extension (registers four tools) and named-exports `createMemoryTools`, `MemoryService`, and `FileSystemMemoryRepository` so `@pi-extensions/agents` can build per-agent memory into an agent session without going through the extension.

## Layout

```text
src/
  domain/entities/memory-entry.ts            MemoryEntry, SemanticMemory, EpisodicMemory, MemoryType
  domain/repositories/memory-repository.ts   MemoryRepository
  application/dto/memory-dto.ts               MemoryCreateDto, MemoryReadDto, MemoryListDto
  application/services/memory.service.ts     MemoryService
  infrastructure/persistence/fs-memory-repository.ts        FileSystemMemoryRepository (one scope)
  infrastructure/persistence/layered-memory-repository.ts    LayeredMemoryRepository (read layers + one write layer)
  index.ts                                   extension entrypoint + named exports
tests/
  fs-memory-repository.test.ts
  layered-memory-repository.test.ts
```

## Commands

```bash
npm run build -w @pi-extensions/memory
npx vitest run packages/memory
```

Dependencies: `@earendil-works/pi-coding-agent`, `@pi-extensions/{observability,settings}`, `js-yaml`, `typebox`.

## Invariants — these are load-bearing

1. **Atomic write via temp file + rename.** `save` writes `<file>.<pid>.<uuid>.tmp`, then renames. On failure it removes the temp file. Do not replace this with `fs.writeFile` on the destination: a crash mid-write would leave a corrupt memory.
2. **Per-file write queue.** `writeQueues` serializes concurrent saves to the same path because the Windows fallback (`rm` then `rename`) races if two writers overlap. There is a test that fires eight concurrent saves of the same name; keep it passing.
3. **`sanitizeName` is a security boundary.** It strips path separators and traversal sequences and rejects `''`, `'.'`, `'..'`. Never construct a file path from a raw user-supplied name.
4. **Frontmatter parsing is non-greedy and anchored.** `/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/` matches only the leading block, so content containing `---` round-trips. There is a test for exactly this.
5. **Layering never invents paths.** `createMemoryTools({ readBaseDirs, writeBaseDir })` wraps every scope in `FileSystemMemoryRepository` inside `LayeredMemoryRepository`. It writes only to `writeBaseDir`, searches the write scope first (so a fresh save is never shadowed), merges `listAll` by name, and deletes from every layer. Scope directories come from `ExtensionLayout`; do not recompute `<cwd>/.pi` in this package.
6. **Missing entries return `null` / no-op.** `getByName` → `null`; `delete` → resolves. Only real I/O errors (anything other than `ENOENT`) propagate.
7. **Tool schemas are TypeBox objects, not prose.** The four `Type.Object` definitions are the runtime contract for the harness.

## Rules

- **Do not add an index, cache, or database.** The whole value proposition is that memory is inspectable markdown. A cache would also have to be invalidated when a human edits a file by hand.
- **Keep the extension and the factory in sync.** `createMemoryTools(rootDir)` is used both by the default export and by `@pi-extensions/agents`. Changing tool names breaks the agent allowlist merge in `pi-agent-executor.ts`, which appends memory tool names to `sessionOptions.tools` explicitly — update both in the same change.
- **`MemoryService` must stay framework-free.** It may use `TelemetryClient`, but no Pi imports and no `fs`. If it needs a new capability, extend `MemoryRepository`.
- **Telemetry records names and span durations, not content.** Keep it that way.

## Testing

Filesystem tests use `mkdtemp` in `os.tmpdir()` with `afterEach` cleanup — never write fixtures into the repo. When touching `save`, `getByName`, or `sanitizeName`, run the full suite: the concurrency and delimiter tests are the ones that catch subtle regressions.
