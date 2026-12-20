import { resolveExtensionLayout } from './application/layout-resolver.js';
import { parsePiExtensionsSettings } from './application/settings-parser.js';
import type { ExtensionLayer, ExtensionLayout, ExtensionResourceKind, ExtensionScope } from './domain/layout.js';
import {
    DEFAULT_PI_EXTENSIONS_SETTINGS,
    PI_EXTENSIONS_LOCATIONS,
    type PiExtensionsLocation,
    type PiExtensionsSettings,
} from './domain/settings.js';
import {
    findProjectRoot,
    readPiExtensionsSettings,
    resolveAgentDir,
    resolveGlobalBaseDir,
    resolveUserSettingsFilePath,
    settingsFilePath,
} from './infrastructure/settings-file.js';

export type { ResolveLayoutInput } from './application/layout-resolver.js';
export type { ReadSettingsOptions } from './infrastructure/settings-file.js';
export type {
    ExtensionLayer,
    ExtensionLayout,
    ExtensionResourceKind,
    ExtensionScope,
    PiExtensionsLocation,
    PiExtensionsSettings,
};
export {
    DEFAULT_PI_EXTENSIONS_SETTINGS,
    findProjectRoot,
    PI_EXTENSIONS_LOCATIONS,
    parsePiExtensionsSettings,
    readPiExtensionsSettings,
    resolveAgentDir,
    resolveExtensionLayout,
    resolveGlobalBaseDir,
    resolveUserSettingsFilePath,
    settingsFilePath,
};

/** Options for {@link loadExtensionLayout}. */
export interface LoadLayoutOptions {
    /** Directory the layout is resolved from. Defaults to `process.cwd()`. */
    readonly cwd?: string;
    /** Project root override; skips the upward `.pi` search. */
    readonly projectRoot?: string;
    /** Global scope override, mainly for tests. Defaults to `~/.pi/extensions`. */
    readonly globalBaseDir?: string;
    /** Parsed settings override, mainly for tests. Defaults to reading the settings files. */
    readonly settings?: PiExtensionsSettings;
    /**
     * User-level settings file, read only when the project does not define `piExtensions`.
     * Defaults to `<agent-dir>/settings.json`. Pass `null` to read the project file alone.
     */
    readonly userSettingsFilePath?: string | null;
}

/**
 * Resolves the storage layout for the project that owns `cwd`.
 *
 * The project's `.pi/settings.json` wins; the user-level `<agent-dir>/settings.json` is the fallback,
 * so `Global` can be enabled once for every repository. This is a synchronous read because every
 * extension resolves its layout once, while it is being loaded.
 */
export function loadExtensionLayout(options: LoadLayoutOptions = {}): ExtensionLayout {
    const cwd = options.cwd ?? process.cwd();
    const projectRoot = options.projectRoot ?? findProjectRoot(cwd) ?? cwd;
    const globalBaseDir = options.globalBaseDir ?? resolveGlobalBaseDir();
    const settings =
        options.settings ??
        readPiExtensionsSettings(projectRoot, { userSettingsFilePath: options.userSettingsFilePath });

    return resolveExtensionLayout({ projectRoot, globalBaseDir, settings });
}
