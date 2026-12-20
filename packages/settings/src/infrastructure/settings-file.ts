import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { parsePiExtensionsSettings } from '../application/settings-parser.js';
import { DEFAULT_PI_EXTENSIONS_SETTINGS, type PiExtensionsSettings } from '../domain/settings.js';

const PROJECT_SETTINGS_DIRECTORY = '.pi';
const SETTINGS_FILE = 'settings.json';
const EXTENSIONS_DIRECTORY = 'extensions';
const AGENT_DIRECTORY = 'agent';

/** Options for {@link readPiExtensionsSettings}. */
export interface ReadSettingsOptions {
    /**
     * User-level settings file, read only when the project does not define `piExtensions`.
     * Defaults to `<agent-dir>/settings.json`. Pass `null` to look at the project file alone.
     */
    readonly userSettingsFilePath?: string | null;
}

/** Absolute path of the project settings file that holds the `piExtensions` block. */
export function settingsFilePath(projectRoot: string): string {
    return join(projectRoot, PROJECT_SETTINGS_DIRECTORY, SETTINGS_FILE);
}

/** Resolves the global scope directory, `~/.pi/extensions` by default. */
export function resolveGlobalBaseDir(homeDir: string = homedir()): string {
    return join(homeDir, PROJECT_SETTINGS_DIRECTORY, EXTENSIONS_DIRECTORY);
}

/**
 * Resolves Pi's agent directory, which holds user-level configuration.
 *
 * Mirrors the host: `PI_CODING_AGENT_DIR` wins, otherwise the default is `~/.pi/agent`.
 */
export function resolveAgentDir(env: NodeJS.ProcessEnv = process.env, homeDir: string = homedir()): string {
    const override = env.PI_CODING_AGENT_DIR?.trim();
    return override ? override : join(homeDir, PROJECT_SETTINGS_DIRECTORY, AGENT_DIRECTORY);
}

/** Absolute path of the user-level settings file that can carry `piExtensions` for every project. */
export function resolveUserSettingsFilePath(agentDir: string = resolveAgentDir()): string {
    return join(agentDir, SETTINGS_FILE);
}

/**
 * Reads `piExtensions` from the project settings, falling back to the user-level settings.
 *
 * The project block wins, matching the host's "project settings override agent-directory settings"
 * rule, so a repository can opt out of global storage that the user enabled. A missing file or a
 * missing block simply falls through. An unreadable, malformed, or invalid file is reported on stderr
 * and skipped, because a typo must not stop the extensions from loading.
 */
export function readPiExtensionsSettings(projectRoot: string, options: ReadSettingsOptions = {}): PiExtensionsSettings {
    const projectSettings = readBlock(settingsFilePath(projectRoot));
    if (projectSettings) return projectSettings;

    const userSettingsFilePath =
        options.userSettingsFilePath === undefined ? resolveUserSettingsFilePath() : options.userSettingsFilePath;
    if (!userSettingsFilePath) return DEFAULT_PI_EXTENSIONS_SETTINGS;

    return readBlock(userSettingsFilePath) ?? DEFAULT_PI_EXTENSIONS_SETTINGS;
}

/** Finds the nearest ancestor of `startDir` that contains a `.pi` directory. */
export function findProjectRoot(startDir: string): string | null {
    let currentDir = startDir;
    for (;;) {
        if (existsSync(join(currentDir, PROJECT_SETTINGS_DIRECTORY))) {
            return currentDir;
        }
        const parentDir = dirname(currentDir);
        if (parentDir === currentDir) {
            return null;
        }
        currentDir = parentDir;
    }
}

// Returns the parsed `piExtensions` block of one settings file, or undefined when the file does not define it.
function readBlock(filePath: string): PiExtensionsSettings | undefined {
    let contents: string;
    try {
        contents = readFileSync(filePath, 'utf8');
    } catch (error) {
        if (!isNotFound(error)) warn(filePath, error);
        return undefined;
    }

    let document: unknown;
    try {
        document = JSON.parse(contents);
    } catch (error) {
        warn(filePath, error);
        return undefined;
    }

    if (!hasPiExtensionsBlock(document)) return undefined;

    try {
        return parsePiExtensionsSettings(document);
    } catch (error) {
        warn(filePath, error);
        return undefined;
    }
}

function hasPiExtensionsBlock(document: unknown): boolean {
    return typeof document === 'object' && document !== null && !Array.isArray(document) && 'piExtensions' in document;
}

function warn(filePath: string, error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[pi-extensions] ${message} (${filePath}). Skipping this settings file.`);
}

function isNotFound(error: unknown): boolean {
    return (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as NodeJS.ErrnoException).code === 'ENOENT'
    );
}
