import type { MemoryEntry, MemoryType } from '../../domain/entities/memory-entry.js';
import type { MemoryRepository } from '../../domain/repositories/memory-repository.js';

/**
 * Reads memories from several scopes and writes them to a single scope.
 *
 * Layers are searched in the order given, so the first layer that has an entry wins. Entries are
 * deleted from every layer, because a shadowed copy would otherwise reappear once the visible one
 * is removed.
 */
export class LayeredMemoryRepository implements MemoryRepository {
    constructor(
        private readonly layers: readonly MemoryRepository[],
        private readonly writeLayer: MemoryRepository,
    ) {}

    save(type: MemoryType, entry: MemoryEntry): Promise<void> {
        return this.writeLayer.save(type, entry);
    }

    async getByName(type: MemoryType, name: string): Promise<MemoryEntry | null> {
        for (const layer of this.layers) {
            const entry = await layer.getByName(type, name);
            if (entry) return entry;
        }
        return null;
    }

    async delete(type: MemoryType, name: string): Promise<void> {
        for (const layer of this.layers) {
            await layer.delete(type, name);
        }
    }

    async listAll(type: MemoryType): Promise<MemoryEntry[]> {
        const entries = new Map<string, MemoryEntry>();
        for (const layer of this.layers) {
            for (const entry of await layer.listAll(type)) {
                if (!entries.has(entry.name)) {
                    entries.set(entry.name, entry);
                }
            }
        }
        return [...entries.values()];
    }
}
