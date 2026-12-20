import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FileAgentRepository } from '../src/infrastructure/file-agent-repo.js';

describe('FileAgentRepository', () => {
    let root: string;
    let repository: FileAgentRepository;

    beforeEach(async () => {
        root = await mkdtemp(path.join(tmpdir(), 'pi-agents-'));
        repository = new FileAgentRepository(root);
    });

    afterEach(async () => {
        await rm(root, { recursive: true, force: true });
    });

    it('loads an agent definition', async () => {
        const dir = path.join(root, 'coder');
        await mkdir(dir, { recursive: true });
        await writeFile(
            path.join(dir, 'AGENT.md'),
            '---\ndescription: Writes code\nname: ../escape\nmodel: test-model\n---\n\nYou are a coder.\n',
            'utf8',
        );

        const agent = await repository.findById('coder');
        expect(agent?.name).toBe('coder');
        expect(agent?.description).toBe('Writes code');
        expect(agent?.context).toContain('You are a coder.');
    });

    it('parses list and multiline frontmatter values', async () => {
        const dir = path.join(root, 'reviewer');
        await mkdir(dir, { recursive: true });
        await writeFile(
            path.join(dir, 'AGENT.md'),
            [
                '---',
                'description: Reviews code',
                'allowedTools:',
                '  - read',
                '  - grep',
                'systemPrompt: |',
                '  You are a reviewer.',
                '  Be concise.',
                '---',
                '',
                'Review the change.',
            ].join('\n'),
            'utf8',
        );

        const agent = await repository.findById('reviewer');
        expect(agent?.allowedTools).toEqual(['read', 'grep']);
        expect(agent?.systemPrompt).toContain('You are a reviewer.\nBe concise.');
        expect(agent?.context).toBe('Review the change.');
    });

    it.each(['..', '../etc', 'a/b', 'a\\b', '.hidden', ''])('rejects unsafe agent name %j', async (name) => {
        await expect(repository.findById(name)).rejects.toThrow('Invalid agent name');
    });
});
