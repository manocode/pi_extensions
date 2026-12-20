import {
    DEFAULT_PI_EXTENSIONS_SETTINGS,
    PI_EXTENSIONS_LOCATIONS,
    type PiExtensionsLocation,
    type PiExtensionsSettings,
} from '../domain/settings.js';

/**
 * Validates a parsed settings document and returns its `piExtensions` block.
 *
 * A missing block or a missing `location` yields the default (`Project`). Location matching is
 * case-insensitive and whitespace-tolerant so `"global"` is accepted; anything else throws, and the
 * caller decides whether to fall back.
 */
export function parsePiExtensionsSettings(document: unknown): PiExtensionsSettings {
    if (document === undefined || document === null) {
        return DEFAULT_PI_EXTENSIONS_SETTINGS;
    }
    if (typeof document !== 'object' || Array.isArray(document)) {
        throw new Error('A settings document must be a JSON object.');
    }

    const block = (document as { piExtensions?: unknown }).piExtensions;
    if (block === undefined || block === null) {
        return DEFAULT_PI_EXTENSIONS_SETTINGS;
    }
    if (typeof block !== 'object' || Array.isArray(block)) {
        throw new Error('piExtensions must be an object, for example { "location": "Global" }.');
    }

    const location = (block as { location?: unknown }).location;
    if (location === undefined || location === null) {
        return DEFAULT_PI_EXTENSIONS_SETTINGS;
    }
    if (typeof location !== 'string') {
        throw new Error('piExtensions.location must be the string "Project" or "Global".');
    }

    const normalized = normalizeLocation(location);
    if (!normalized) {
        throw new Error(
            `Invalid piExtensions.location '${location}'. Expected one of: ${PI_EXTENSIONS_LOCATIONS.join(', ')}.`,
        );
    }

    return { location: normalized };
}

function normalizeLocation(value: string): PiExtensionsLocation | undefined {
    const candidate = value.trim().toLowerCase();
    return PI_EXTENSIONS_LOCATIONS.find((location) => location.toLowerCase() === candidate);
}
