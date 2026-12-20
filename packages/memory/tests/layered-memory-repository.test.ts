import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EpisodicMemory, SemanticMemory } from '../src/domain/entities/memory-entry.js';
import { FileSystemMemoryRepository } from '../src/infrastructure/persistence/fs-memory-repository.js';
import { LayeredMemoryRepository } from '../src/infrastructure/persistence/layered-memory-repository.js';

describe('LayeredMemoryRepository', () => {
    let projectBaseDir: string;
    let globalBaseDir: string;
    let projectLayer: FileSystemMemoryRepository;
    let globalLayer: FileSystemMemoryRepository;
    let repository: LayeredMemoryRepository;

    beforeEach(async () => {
        projectBaseDir = await mkdtemp(path.join(tmpdir(), 'pi-memory-project-'));
        globalBaseDir = await mkdtemp(path.join(tmpdir(), 'pi-memory-global-'));
        projectLayer = new FileSystemMemoryRepository(projectBaseDir);
        globalLayer = new FileSystemMemoryRepository(globalBaseDir);
        // Global mode: the global scope is the write target and is searched first.
        repository = new LayeredMemoryRepository([globalLayer, projectLayer], globalLayer);
    });

    afterEach(async () => {
        await rm(projectBaseDir, { recursive: true, force: true });
        await rm(globalBaseDir, { recursive: true, force: true });
    });

    it('writes to the write layer and reads it back', async () => {
        await repository.save('semantic', new SemanticMemory('decision', 'Shared', 'Use ESM.'));

        const stored = await globalLayer.getByName('semantic', 'decision');
        expect(stored?.content).toBe('Use ESM.');
        await expect(projectLayer.getByName('semantic', 'decision')).resolves.toBeNull();
        await expect(repository.getByName('semantic', 'decision')).resolves.toMatchObject({ content: 'Use ESM.' });
    });

    it('falls back to the project layer for entries that are not global', async () => {
        await projectLayer.save('episodic', new EpisodicMemory('local', 'Local', 'Project only.'));

        await expect(repository.getByName('episodic', 'local')).resolves.toMatchObject({ content: 'Project only.' });
        await expect(repository.listAll('episodic')).resolves.toHaveLength(1);
    });

    it('merges lists with the write layer taking precedence', async () => {
        await projectLayer.save('semantic', new SemanticMemory('shared', 'Project', 'project body'));
        await projectLayer.save('semantic', new SemanticMemory('project-only', 'Project', 'project body'));
        await globalLayer.save('semantic', new SemanticMemory('shared', 'Global', 'global body'));
        await globalLayer.save('semantic', new SemanticMemory('global-only', 'Global', 'global body'));

        const entries = await repository.listAll('semantic');

        expect(entries.map((entry) => entry.name).sort()).toEqual(['global-only', 'project-only', 'shared']);
        expect(entries.find((entry) => entry.name === 'shared')?.content).toBe('global body');
    });

    it('deletes an entry from every layer so shadowed copies do not reappear', async () => {
        await projectLayer.save('semantic', new SemanticMemory('shared', 'Project', 'project body'));
        await globalLayer.save('semantic', new SemanticMemory('shared', 'Global', 'global body'));

        await repository.delete('semantic', 'shared');

        await expect(projectLayer.getByName('semantic', 'shared')).resolves.toBeNull();
        await expect(globalLayer.getByName('semantic', 'shared')).resolves.toBeNull();
        await expect(repository.getByName('semantic', 'shared')).resolves.toBeNull();
    });
});
