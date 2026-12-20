import type { MemoryEntry, MemoryType } from '../entities/memory-entry.js';

/**
 * Interface for memory persistence operations.
 */
export interface MemoryRepository {
    save(type: MemoryType, entry: MemoryEntry): Promise<void>;
    getByName(type: MemoryType, name: string): Promise<MemoryEntry | null>;
    delete(type: MemoryType, name: string): Promise<void>;
    listAll(type: MemoryType): Promise<MemoryEntry[]>;
}
