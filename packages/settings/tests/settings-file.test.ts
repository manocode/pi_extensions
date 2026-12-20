import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    findProjectRoot,
    loadExtensionLayout,
    readPiExtensionsSettings,
    resolveAgentDir,
    resolveGlobalBaseDir,
    resolveUserSettingsFilePath,
    settingsFilePath,
} from '../src/index.js';

describe('settings file resolution', () => {
    let root: string;
    let userSettingsFilePath: string;

    beforeEach(async () => {
        root = await mkdtemp(path.join(tmpdir(), 'pi-settings-'));
        await mkdir(path.join(root, '.pi'), { recursive: true });
        userSettingsFilePath = path.join(root, 'user-agent', 'settings.json');
        await mkdir(path.dirname(userSettingsFilePath), { recursive: true });
    });

    afterEach(async () => {
        vi.restoreAllMocks();
        await rm(root, { recursive: true, force: true });
    });

    async function writeSettings(contents: string): Promise<void> {
        await writeFile(settingsFilePath(root), contents, 'utf8');
    }

    async function writeUserSettings(contents: string): Promise<void> {
        await writeFile(userSettingsFilePath, contents, 'utf8');
    }

    it('points at the project settings file', () => {
        expect(settingsFilePath(root)).toBe(path.join(root, '.pi', 'settings.json'));
    });

    it('defaults to Project when neither file defines the block', () => {
        expect(readPiExtensionsSettings(root, { userSettingsFilePath })).toEqual({ location: 'Project' });
    });

    it('reads a Global location', async () => {
        await writeSettings(JSON.stringify({ piExtensions: { location: 'Global' } }));
        expect(readPiExtensionsSettings(root, { userSettingsFilePath })).toEqual({ location: 'Global' });
    });

    it('falls back to the user-level settings when the project does not define the block', async () => {
        await writeUserSettings(JSON.stringify({ piExtensions: { location: 'Global' } }));

        expect(readPiExtensionsSettings(root, { userSettingsFilePath })).toEqual({ location: 'Global' });
    });

    it('lets the project block override the user-level settings', async () => {
        await writeUserSettings(JSON.stringify({ piExtensions: { location: 'Global' } }));
        await writeSettings(JSON.stringify({ piExtensions: { location: 'Project' } }));

        expect(readPiExtensionsSettings(root, { userSettingsFilePath })).toEqual({ location: 'Project' });
    });

    it('ignores the user-level settings when asked to', async () => {
        await writeUserSettings(JSON.stringify({ piExtensions: { location: 'Global' } }));

        expect(readPiExtensionsSettings(root, { userSettingsFilePath: null })).toEqual({ location: 'Project' });
    });

    it('falls back to Project and warns when the JSON or the value is invalid', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

        await writeSettings('{ not json');
        expect(readPiExtensionsSettings(root, { userSettingsFilePath })).toEqual({ location: 'Project' });
        expect(warn).toHaveBeenCalledTimes(1);

        await writeSettings(JSON.stringify({ piExtensions: { location: 'Sideways' } }));
        expect(readPiExtensionsSettings(root, { userSettingsFilePath })).toEqual({ location: 'Project' });
        expect(warn).toHaveBeenCalledTimes(2);
        expect(String(warn.mock.calls[1][0])).toContain("Invalid piExtensions.location 'Sideways'");
    });

    it('still honors a valid user-level setting when the project block is invalid', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        await writeUserSettings(JSON.stringify({ piExtensions: { location: 'Global' } }));
        await writeSettings(JSON.stringify({ piExtensions: { location: 'Sideways' } }));

        expect(readPiExtensionsSettings(root, { userSettingsFilePath })).toEqual({ location: 'Global' });
    });

    it('resolves the global scope under the agent directory', () => {
        expect(resolveGlobalBaseDir(path.join('/', 'home', 'user'))).toBe(
            path.join('/', 'home', 'user', '.pi', 'extensions'),
        );
    });

    it('resolves the user settings file from PI_CODING_AGENT_DIR or the default agent directory', () => {
        expect(resolveAgentDir({}, path.join('/', 'home', 'user'))).toBe(
            path.join('/', 'home', 'user', '.pi', 'agent'),
        );
        expect(resolveUserSettingsFilePath(path.join('/', 'custom', 'agent'))).toBe(
            path.join('/', 'custom', 'agent', 'settings.json'),
        );
    });

    it('finds the nearest ancestor that owns a .pi directory', async () => {
        const nested = path.join(root, 'packages', 'deep');
        await mkdir(nested, { recursive: true });

        expect(findProjectRoot(nested)).toBe(root);
        expect(findProjectRoot(root)).toBe(root);
    });

    it('loads a layered layout from the project settings file', async () => {
        await writeSettings(JSON.stringify({ piExtensions: { location: 'Global' } }));
        const globalBaseDir = path.join(root, 'global');

        const layout = loadExtensionLayout({ cwd: root, globalBaseDir, userSettingsFilePath });

        expect(layout.mode).toBe('Global');
        expect(layout.baseDirs).toEqual([path.join(root, '.pi'), globalBaseDir]);
        expect(layout.writeBaseDir).toBe(globalBaseDir);
    });

    it('loads Global from the user-level settings file', async () => {
        await writeUserSettings(JSON.stringify({ piExtensions: { location: 'Global' } }));
        const globalBaseDir = path.join(root, 'global');

        const layout = loadExtensionLayout({ cwd: root, globalBaseDir, userSettingsFilePath });

        expect(layout.mode).toBe('Global');
        expect(layout.writeBaseDir).toBe(globalBaseDir);
    });

    it('keeps the project layer when the setting is Project', async () => {
        const layout = loadExtensionLayout({
            cwd: root,
            globalBaseDir: path.join(root, 'global'),
            userSettingsFilePath,
        });

        expect(layout.mode).toBe('Project');
        expect(layout.layers).toHaveLength(1);
        expect(layout.writeBaseDir).toBe(path.join(root, '.pi'));
    });
});
