import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveExtensionLayout } from '../src/application/layout-resolver.js';

describe('resolveExtensionLayout', () => {
    const projectRoot = join('/', 'work', 'app');
    const globalBaseDir = join('/', 'home', 'user', '.pi', 'extensions');

    it('keeps everything in the project by default', () => {
        const layout = resolveExtensionLayout({ projectRoot, globalBaseDir });

        expect(layout.mode).toBe('Project');
        expect(layout.layers.map((layer) => layer.scope)).toEqual(['Project']);
        expect(layout.writeLayer.scope).toBe('Project');
        expect(layout.baseDirs).toEqual([join(projectRoot, '.pi')]);
        expect(layout.writeBaseDir).toBe(join(projectRoot, '.pi'));
        expect(layout.dirs('agents')).toEqual([join(projectRoot, '.pi', 'agents')]);
        expect(layout.writeDir('workflows')).toBe(join(projectRoot, '.pi', 'workflows'));
    });

    it('reads the project first and the global scope second in Global mode', () => {
        const layout = resolveExtensionLayout({
            projectRoot,
            globalBaseDir,
            settings: { location: 'Global' },
        });

        expect(layout.mode).toBe('Global');
        expect(layout.layers.map((layer) => layer.scope)).toEqual(['Project', 'Global']);
        expect(layout.baseDirs).toEqual([join(projectRoot, '.pi'), globalBaseDir]);
        expect(layout.dirs('graphs')).toEqual([join(projectRoot, '.pi', 'graphs'), join(globalBaseDir, 'graphs')]);
    });

    it('writes new resources to the global scope in Global mode', () => {
        const layout = resolveExtensionLayout({
            projectRoot,
            globalBaseDir,
            settings: { location: 'Global' },
        });

        expect(layout.writeLayer.scope).toBe('Global');
        expect(layout.writeBaseDir).toBe(globalBaseDir);
        expect(layout.writeDir('memory')).toBe(join(globalBaseDir, 'memory'));
        // Reads still prefer the project, so a project resource overrides a global one.
        expect(layout.dirs('memory')[0]).toBe(join(projectRoot, '.pi', 'memory'));
    });

    it('rejects empty directories', () => {
        expect(() => resolveExtensionLayout({ projectRoot: '', globalBaseDir })).toThrow(
            'projectRoot must be a non-empty directory path.',
        );
        expect(() => resolveExtensionLayout({ projectRoot, globalBaseDir: '  ' })).toThrow(
            'globalBaseDir must be a non-empty directory path.',
        );
    });
});
