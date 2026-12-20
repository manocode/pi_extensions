import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EpisodicMemory, SemanticMemory } from '../src/domain/entities/memory-entry.js';
import { FileSystemMemoryRepository } from '../src/infrastructure/persistence/fs-memory-repository.js';

describe('FileSystemMemoryRepository', () => {
    let root: string;
    let repository: FileSystemMemoryRepository;

    beforeEach(async () => {
        root = await mkdtemp(path.join(tmpdir(), 'pi-memory-'));
        repository = new FileSystemMemoryRepository(root);
    });

    afterEach(async () => {
        await rm(root, { recursive: true, force: true });
    });

    it('round-trips content containing frontmatter delimiters', async () => {
        const entry = new SemanticMemory(
            'architecture notes',
            'Important project decisions',
            'Use ESM.\n\n---\n\nDo not use CommonJS.',
        );

        await repository.save('semantic', entry);
        const loaded = await repository.getByName('semantic', 'architecture notes');

        expect(loaded).toBeInstanceOf(SemanticMemory);
        expect(loaded?.name).toBe('architecture notes');
        expect(loaded?.description).toBe('Important project decisions');
        expect(loaded?.content).toBe('Use ESM.\n\n---\n\nDo not use CommonJS.');
    });

    it('lists all memories of a type', async () => {
        await repository.save('episodic', new EpisodicMemory('one', 'First', 'Body one'));
        await repository.save('episodic', new EpisodicMemory('two', 'Second', 'Body two'));

        const entries = await repository.listAll('episodic');
        expect(entries.map((entry) => entry.name).sort()).toEqual(['one', 'two']);
    });

    it('returns null for a missing entry and ignores deleting a missing entry', async () => {
        await expect(repository.getByName('semantic', 'missing')).resolves.toBeNull();
        await expect(repository.delete('semantic', 'missing')).resolves.toBeUndefined();
    });

    it('rejects an empty or unsafe memory name', async () => {
        await expect(repository.getByName('semantic', '')).rejects.toThrow('Memory name is required');
        await expect(repository.getByName('semantic', '..')).rejects.toThrow('Invalid memory name');
    });

    it('keeps concurrent writes to the same name readable', async () => {
        await Promise.all(
            Array.from({ length: 8 }, (_, index) =>
                repository.save('semantic', new SemanticMemory('shared', 'Concurrent', `Body ${index}`)),
            ),
        );

        const loaded = await repository.getByName('semantic', 'shared');
        expect(loaded?.content).toMatch(/^Body \d$/);

        const files = await readdir(path.join(root, 'memory', 'semantic'));
        expect(files).toEqual(['shared.md']);
    });

    it('does not leave temporary files behind', async () => {
        await repository.save('semantic', new SemanticMemory('atomic', 'Atomic', 'Body'));

        const dir = path.join(root, 'memory', 'semantic');
        const files = await readdir(dir);
        expect(files).toEqual(['atomic.md']);
    });
});
