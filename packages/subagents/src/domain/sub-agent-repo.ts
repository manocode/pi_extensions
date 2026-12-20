import type { SubAgent } from './sub-agent.js';

// Provides an abstraction for persisting and retrieving sub-agent definitions.
export interface SubAgentRepository {
    findById(type: string): Promise<SubAgent | null>;
    findAll(): Promise<SubAgent[]>;
}
