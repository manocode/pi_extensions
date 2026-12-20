import type { TelemetryClient } from '@pi-extensions/observability';
import {
    EpisodicMemory,
    type MemoryEntry,
    type MemoryType,
    SemanticMemory,
} from '../../domain/entities/memory-entry.js';
import type { MemoryRepository } from '../../domain/repositories/memory-repository.js';
import type { MemoryCreateDto, MemoryListDto, MemoryReadDto } from '../dto/memory-dto.js';

/**
 * Service for managing semantic and episodic memories.
 */
export class MemoryService {
    private readonly repository: MemoryRepository;

    constructor(
        repository: MemoryRepository,
        private readonly telemetry?: TelemetryClient,
    ) {
        this.repository = repository;
    }

    async saveMemory(type: MemoryType, dto: MemoryCreateDto): Promise<MemoryEntry> {
        const span = this.telemetry?.startSpan(`memory:save:${type}`, { attributes: { name: dto.name } });
        try {
            if (!dto?.name || !dto?.content) {
                throw new Error('Invalid memory DTO: name and content are required.');
            }
            const entry =
                type === 'semantic'
                    ? new SemanticMemory(dto.name, dto.description || '', dto.content)
                    : new EpisodicMemory(dto.name, dto.description || '', dto.content);
            await this.repository.save(type, entry);
            return entry;
        } finally {
            if (span) this.telemetry?.endSpan(span);
        }
    }

    async getMemory(type: MemoryType, name: string): Promise<MemoryReadDto | null> {
        const span = this.telemetry?.startSpan(`memory:get:${type}`, { attributes: { name } });
        try {
            const entry = await this.repository.getByName(type, name);
            if (!entry) return null;
            return {
                name: entry.name,
                description: entry.description,
                content: entry.content,
                timestamp: entry.timestamp,
            };
        } finally {
            if (span) this.telemetry?.endSpan(span);
        }
    }

    async listMemories(type: MemoryType): Promise<MemoryListDto[]> {
        const span = this.telemetry?.startSpan(`memory:list:${type}`);
        try {
            const entries = await this.repository.listAll(type);
            return entries.map((entry) => ({
                name: entry.name,
                description: entry.description,
                timestamp: entry.timestamp,
            }));
        } finally {
            if (span) this.telemetry?.endSpan(span);
        }
    }

    async deleteMemory(type: MemoryType, name: string): Promise<void> {
        const span = this.telemetry?.startSpan(`memory:delete:${type}`, { attributes: { name } });
        try {
            await this.repository.delete(type, name);
        } finally {
            if (span) this.telemetry?.endSpan(span);
        }
    }
}
