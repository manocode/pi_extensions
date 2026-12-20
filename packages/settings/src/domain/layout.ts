import type { PiExtensionsLocation } from './settings.js';

/** A single storage scope: the project's `.pi` directory or the global `~/.pi/extensions`. */
export type ExtensionScope = 'Project' | 'Global';

/** Resource kinds that live in a scope directory. */
export type ExtensionResourceKind = 'agents' | 'workflows' | 'graphs' | 'memory';

/** One storage scope with the directory that holds its resources. */
export interface ExtensionLayer {
    readonly scope: ExtensionScope;
    readonly baseDir: string;
}

/**
 * Where every pi-extensions resource is read from and written to.
 *
 * `layers` is ordered by precedence: the first layer that defines a resource of a given name wins.
 * `writeLayer` is where new resources are created; in `Global` mode it is the shared scope.
 */
export interface ExtensionLayout {
    /** The resolved `piExtensions.location`. */
    readonly mode: PiExtensionsLocation;
    /** Read layers, highest precedence first. */
    readonly layers: readonly ExtensionLayer[];
    /** Layer that new resources are written to. */
    readonly writeLayer: ExtensionLayer;
    /** Scope base directories in read precedence order (`<project>/.pi`, `~/.pi/extensions`). */
    readonly baseDirs: readonly string[];
    /** Scope base directory new data is written to. */
    readonly writeBaseDir: string;
    /** Resource directories in read precedence order, for example `agents` or `graphs`. */
    dirs(kind: ExtensionResourceKind): readonly string[];
    /** Directory new resources of `kind` are written to. */
    writeDir(kind: ExtensionResourceKind): string;
}
