import type { Agent } from '../domain/agent.js';
import type { AgentRepository } from '../domain/agent-repo.js';

// Reads agent definitions from several scopes, where the first repository that knows a name wins.
export class LayeredAgentRepository implements AgentRepository {
    constructor(private readonly repositories: readonly AgentRepository[]) {}

    // Returns the highest-precedence definition of an agent.
    async findById(type: string): Promise<Agent | null> {
        for (const repository of this.repositories) {
            const agent = await repository.findById(type);
            if (agent) return agent;
        }
        return null;
    }

    // Merges every scope by agent name, keeping the highest-precedence definition.
    async findAll(): Promise<Agent[]> {
        const agents = new Map<string, Agent>();
        for (const repository of this.repositories) {
            for (const agent of await repository.findAll()) {
                if (!agents.has(agent.name)) {
                    agents.set(agent.name, agent);
                }
            }
        }
        return [...agents.values()];
    }
}
