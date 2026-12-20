import type { Agent } from './agent.js';

// Provides an abstraction for persisting and retrieving agent definitions.
export interface AgentRepository {
    findById(type: string): Promise<Agent | null>;
    findAll(): Promise<Agent[]>;
}
