/**
 * Represents a single unit of memory with metadata and content.
 */
export abstract class MemoryEntry {
    constructor(
        public readonly name: string,
        public readonly description: string,
        public readonly content: string,
        public readonly timestamp: Date = new Date(),
    ) {}
}

/**
 * Represents factual, general knowledge that is independent of a specific experience.
 */
export class SemanticMemory extends MemoryEntry {}

/**
 * Represents a record of a specific event or experience.
 */
export class EpisodicMemory extends MemoryEntry {}

export type MemoryType = 'semantic' | 'episodic';
