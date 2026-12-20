import { describe, expect, it, vi } from 'vitest';
import type { Agent } from '../src/domain/agent.js';
import type { AgentRepository } from '../src/domain/agent-repo.js';
import { LayeredAgentRepository } from '../src/infrastructure/layered-agent-repo.js';

function agent(name: string, description: string): Agent {
    return { name, description, context: '' };
}

function repository(agents: Agent[]): AgentRepository {
    return {
        findById: async (name: string) => agents.find((candidate) => candidate.name === name) ?? null,
        findAll: async () => agents,
    };
}

describe('LayeredAgentRepository', () => {
    it('returns the highest-precedence definition first', async () => {
        const repositoryUnderTest = new LayeredAgentRepository([
            repository([agent('shared', 'project')]),
            repository([agent('shared', 'global'), agent('global-only', 'global')]),
        ]);

        await expect(repositoryUnderTest.findById('shared')).resolves.toMatchObject({ description: 'project' });
        await expect(repositoryUnderTest.findById('global-only')).resolves.toMatchObject({ description: 'global' });
        await expect(repositoryUnderTest.findById('missing')).resolves.toBeNull();
    });

    it('merges every scope and keeps the first definition of a name', async () => {
        const repositoryUnderTest = new LayeredAgentRepository([
            repository([agent('shared', 'project')]),
            repository([agent('shared', 'global'), agent('global-only', 'global')]),
        ]);

        const agents = await repositoryUnderTest.findAll();

        expect(agents.map((entry) => entry.name).sort()).toEqual(['global-only', 'shared']);
        expect(agents.find((entry) => entry.name === 'shared')?.description).toBe('project');
    });

    it('stops asking lower layers once a name is found', async () => {
        const second = repository([agent('shared', 'global')]);
        const findById = vi.spyOn(second, 'findById');

        const repositoryUnderTest = new LayeredAgentRepository([repository([agent('shared', 'project')]), second]);

        await repositoryUnderTest.findById('shared');
        expect(findById).not.toHaveBeenCalled();
    });
});
