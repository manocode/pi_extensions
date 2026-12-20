import { describe, expect, it } from 'vitest';
import { parsePiExtensionsSettings } from '../src/application/settings-parser.js';

describe('parsePiExtensionsSettings', () => {
    it('defaults to Project when the block or the location is missing', () => {
        expect(parsePiExtensionsSettings({})).toEqual({ location: 'Project' });
        expect(parsePiExtensionsSettings({ piExtensions: {} })).toEqual({ location: 'Project' });
        expect(parsePiExtensionsSettings(null)).toEqual({ location: 'Project' });
    });

    it('accepts both documented locations', () => {
        expect(parsePiExtensionsSettings({ piExtensions: { location: 'Project' } })).toEqual({ location: 'Project' });
        expect(parsePiExtensionsSettings({ piExtensions: { location: 'Global' } })).toEqual({ location: 'Global' });
    });

    it('normalizes casing and surrounding whitespace', () => {
        expect(parsePiExtensionsSettings({ piExtensions: { location: ' global ' } })).toEqual({ location: 'Global' });
        expect(parsePiExtensionsSettings({ piExtensions: { location: 'PROJECT' } })).toEqual({ location: 'Project' });
    });

    it('rejects unknown locations and malformed blocks', () => {
        expect(() => parsePiExtensionsSettings({ piExtensions: { location: 'Home' } })).toThrow(
            "Invalid piExtensions.location 'Home'. Expected one of: Project, Global.",
        );
        expect(() => parsePiExtensionsSettings({ piExtensions: { location: 42 } })).toThrow(
            'piExtensions.location must be the string "Project" or "Global".',
        );
        expect(() => parsePiExtensionsSettings({ piExtensions: [] })).toThrow('piExtensions must be an object');
        expect(() => parsePiExtensionsSettings('nope')).toThrow('A settings document must be a JSON object.');
    });
});
