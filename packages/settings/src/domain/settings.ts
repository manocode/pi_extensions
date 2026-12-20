/**
 * Storage scopes accepted by the `piExtensions.location` setting.
 *
 * `Project` keeps every resource inside `<project>/.pi`. `Global` additionally reads the
 * shared `~/.pi/extensions` directory and writes new resources there.
 */
export type PiExtensionsLocation = 'Project' | 'Global';

/** The canonical spellings of {@link PiExtensionsLocation}, in documentation order. */
export const PI_EXTENSIONS_LOCATIONS: readonly PiExtensionsLocation[] = ['Project', 'Global'];

/**
 * The `piExtensions` block of a settings document.
 */
export interface PiExtensionsSettings {
    /** Where resources are read from and written to. */
    readonly location: PiExtensionsLocation;
}

/** Settings used when no settings file exists or it does not mention `piExtensions`. */
export const DEFAULT_PI_EXTENSIONS_SETTINGS: PiExtensionsSettings = { location: 'Project' };
