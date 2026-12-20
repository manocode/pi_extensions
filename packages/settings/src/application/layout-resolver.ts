import { join } from 'node:path';
import type { ExtensionLayer, ExtensionLayout, ExtensionResourceKind } from '../domain/layout.js';
import { DEFAULT_PI_EXTENSIONS_SETTINGS, type PiExtensionsSettings } from '../domain/settings.js';

/** Inputs required to resolve a layout. */
export interface ResolveLayoutInput {
    /** Directory of the project that owns `<projectRoot>/.pi`. */
    readonly projectRoot: string;
    /** Global scope directory, normally `~/.pi/extensions`. */
    readonly globalBaseDir: string;
    /** Parsed `piExtensions` block. Defaults to `Project`. */
    readonly settings?: PiExtensionsSettings;
}

/**
 * Builds the read/write layout used by every extension.
 *
 * `Project` (the default) uses only `<projectRoot>/.pi`. `Global` reads the project directory first
 * and the shared `globalBaseDir` second, so a project resource overrides a global one with the same
 * name, but writes new resources to the shared directory.
 */
export function resolveExtensionLayout(input: ResolveLayoutInput): ExtensionLayout {
    assertDirectory('projectRoot', input.projectRoot);
    assertDirectory('globalBaseDir', input.globalBaseDir);

    const settings = input.settings ?? DEFAULT_PI_EXTENSIONS_SETTINGS;
    const projectLayer: ExtensionLayer = { scope: 'Project', baseDir: join(input.projectRoot, '.pi') };
    const globalLayer: ExtensionLayer = { scope: 'Global', baseDir: input.globalBaseDir };
    const layers = settings.location === 'Global' ? [projectLayer, globalLayer] : [projectLayer];
    const writeLayer = settings.location === 'Global' ? globalLayer : projectLayer;

    return {
        mode: settings.location,
        layers,
        writeLayer,
        baseDirs: layers.map((layer) => layer.baseDir),
        writeBaseDir: writeLayer.baseDir,
        dirs: (kind: ExtensionResourceKind) => layers.map((layer) => join(layer.baseDir, kind)),
        writeDir: (kind: ExtensionResourceKind) => join(writeLayer.baseDir, kind),
    };
}

function assertDirectory(name: string, value: string): void {
    if (typeof value !== 'string' || value.trim() === '') {
        throw new Error(`${name} must be a non-empty directory path.`);
    }
}
