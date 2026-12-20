# @pi-extensions/settings

Decides **where** the pi-extensions store their resources. One small settings block in `.pi/settings.json` switches the whole suite between project-local and shared storage without touching any file paths:

```json
{
  "piExtensions": { "location": "Global" }
}
```

```ts
import { loadExtensionLayout } from '@pi-extensions/settings';

const layout = loadExtensionLayout();

layout.mode;              // 'Project' | 'Global'
layout.baseDirs;         // ['<project>/.pi'] or ['<project>/.pi', '~/.pi/extensions']
layout.writeBaseDir;     // where new resources go
layout.dirs('agents');   // read precedence order
layout.writeDir('graphs');
```

This package has no dependencies — internal or external beyond Node built-ins. It is the shared leaf that `agents`, `workflows`, `graphs`, and `memory` all depend on, which is why the resolution logic does not live in any of them: `agents` depends on `memory`, so a helper in either would create a cycle.

## Locations

| `piExtensions.location` | Read layers (highest precedence first) | Write layer |
| --- | --- | --- |
| absent, `"Project"` | `<project>/.pi` | `<project>/.pi` |
| `"Global"` | `<project>/.pi`, then `~/.pi/extensions` | `~/.pi/extensions` |

The block is read from the project's `.pi/settings.json` first and from the user-level `<agent-dir>/settings.json` second, so `Global` can be enabled once for every repository:

```text
<project>/.pi/settings.json     piExtensions block?  -> use it
<agent-dir>/settings.json       piExtensions block?  -> use it
otherwise                                            -> Project
```

`<agent-dir>` is `PI_CODING_AGENT_DIR` when set, otherwise `~/.pi/agent` — the same rule the host uses.

Resource kinds are `agents`, `workflows`, `graphs`, and `memory`. A layer's `baseDir` is the directory that *contains* those folders, so the project agent directory is `<project>/.pi/agents` and the global one is `~/.pi/extensions/agents`.

## API

| Export | Behaviour |
| --- | --- |
| `loadExtensionLayout(options?)` | Finds the project root, reads the settings files, and returns a resolved `ExtensionLayout`. Synchronous: every extension resolves once while loading. |
| `resolveExtensionLayout(input)` | Pure layout construction from `projectRoot`, `globalBaseDir`, and parsed `settings`. |
| `parsePiExtensionsSettings(document)` | Validates a parsed settings document. Throws on a malformed block or an unknown `location`. |
| `readPiExtensionsSettings(projectRoot, options?)` | Reads the project block, else the user-level block, else `Project`. Unreadable, malformed, or invalid files warn on stderr and are skipped. Pass `userSettingsFilePath: null` to read the project file alone. |
| `resolveAgentDir(env?, homeDir?)` | `PI_CODING_AGENT_DIR`, else `~/.pi/agent`. |
| `resolveUserSettingsFilePath(agentDir?)` | `<agent-dir>/settings.json`. |
| `findProjectRoot(startDir)` | Nearest ancestor containing a `.pi` directory, or `null`. |
| `resolveGlobalBaseDir(homeDir?)` | `~/.pi/extensions`. |
| `settingsFilePath(projectRoot)` | `<projectRoot>/.pi/settings.json`. |

`location` is matched case-insensitively and with surrounding whitespace ignored, so `"global"` and `" GLOBAL "` both work. Everything else is rejected rather than guessed.

## Design notes

- **The project layer is always readable, even in `Global` mode.** A repository can keep one agent — or a graph under active development — local while inheriting everything else from the shared directory. The first layer that defines a name wins.
- **Reads and writes differ in `Global` mode.** Definitions are project-first; new content (saved memories, skills an agent writes) goes to the shared directory so it is available to other projects.
- **Project overrides user.** `.pi/settings.json` wins over `<agent-dir>/settings.json`, matching the host's own precedence, so a repository can opt out of global storage that the user enabled everywhere. The block wins as a whole; there is no per-key merge.
- **Failure to read a setting is not fatal.** A typo in either file must not stop the extensions from loading, so the reader warns, skips that file, and continues to the next one. Programmatic callers of `parsePiExtensionsSettings` still get a throw.
- **The reader is synchronous.** It reads one small file per extension load; making every factory async to save it would cost more than it buys.

## Install

Workspace-local only:

```bash
npm install @pi-extensions/settings -w @pi-extensions/<consumer>
```
