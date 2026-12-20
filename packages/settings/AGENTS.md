# AGENTS.md — @pi-extensions/settings

Package-local working rules. The root [`AGENTS.md`](../../AGENTS.md) also applies.

## What this package is

A leaf library that resolves where the other packages read and write their resources. It is the only shared dependency of all four extensions: `agents` depends on `memory`, so a layout helper in either of them would create a cycle. Keep it dependency-free.

## Layout

```text
src/
  domain/settings.ts                 PiExtensionsLocation, PiExtensionsSettings, DEFAULT_PI_EXTENSIONS_SETTINGS
  domain/layout.ts                   ExtensionScope, ExtensionResourceKind, ExtensionLayer, ExtensionLayout
  application/settings-parser.ts     parsePiExtensionsSettings
  application/layout-resolver.ts     resolveExtensionLayout
  infrastructure/settings-file.ts    readPiExtensionsSettings, findProjectRoot, resolveGlobalBaseDir, settingsFilePath
  index.ts                           loadExtensionLayout + re-exports
tests/
  settings-parser.test.ts
  layout-resolver.test.ts
  settings-file.test.ts
```

## Commands

```bash
npm run build -w @pi-extensions/settings
npx vitest run packages/settings
```

## Invariants — these are load-bearing

1. **`layers` is precedence order, not load order.** `layers[0]` wins when two layers define the same resource name. `Global` mode puts `Project` first and `Global` second, so a project agent overrides the shared agent of the same name.
2. **`Project` is the default everywhere.** No settings file, no `piExtensions` block, no `location`, or an unreadable/invalid file all resolve to a single project layer. Never make `Global` the implicit default.
3. **Reads fall back, writes do not.** In `Global` mode `baseDirs` has two entries and `writeBaseDir` has one. Do not "unify" them — the asymmetry is the feature: definitions are inherited, new content is shared.
4. **The parser throws; the file reader warns.** `parsePiExtensionsSettings` is the strict contract for programmatic callers. `readPiExtensionsSettings` catches, warns on stderr with the file path, skips that file, and continues, because a bad settings file must not stop the host from loading its extensions.
5. **Project settings override user settings.** `readPiExtensionsSettings` tries `<project>/.pi/settings.json` first and falls back to `<agent-dir>/settings.json`, mirroring the host's precedence. A project block therefore opts a repository out of a user-level `Global`. Do not merge per key: the block wins or it does not, and the user file must never override an explicit project choice.
6. **`baseDir` contains the resource folders.** It is `<project>/.pi` or `~/.pi/extensions`, not `<project>/.pi/agents`. `dirs(kind)` and `writeDir(kind)` do the join; consumers must not hand-build these paths.
7. **`findProjectRoot` lives here now.** `@pi-extensions/agents` re-exports it for compatibility. Do not reintroduce a second implementation.

## Rules

- **Do not add path configuration beyond `location`.** Per-kind overrides invite a combinatorial test matrix; the two-scope model is deliberate.
- **Do not add caching.** `loadExtensionLayout` is called once per extension load; a cache would only make `/reload` semantics harder to reason about.
- **Do not import Node built-ins from `domain/`.** It holds types and one frozen default object. `node:path` joins belong in `application/` and `infrastructure/`.
- **Resolve the user settings path with the host's rule.** `PI_CODING_AGENT_DIR` wins over `~/.pi/agent`; do not hard-code `homedir()` for user-level reads. Tests must pass an explicit `userSettingsFilePath` (or `null`), otherwise a developer's real user settings can change a test result.

## Testing

`settings-file.test.ts` uses `mkdtemp` under `os.tmpdir()` and cleans up in `afterEach`; never point the tests at the repository's own `.pi` directory. The parser and resolver tests are pure and should stay that way.
