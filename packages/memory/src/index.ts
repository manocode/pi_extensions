import * as path from 'node:path';
import { defineTool, type ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { type Static, Type } from 'typebox';
import { MemoryService } from './application/services/memory.service.js';
import { FileSystemMemoryRepository } from './infrastructure/persistence/fs-memory-repository.js';

export interface MemoryExtensionOptions {
    rootDir?: string;
}

const memoryType = Type.Union([Type.Literal('semantic'), Type.Literal('episodic')]);

const saveMemoryParameters = Type.Object({
    type: memoryType,
    dto: Type.Object({
        name: Type.String({ description: 'Unique identifier for the memory' }),
        description: Type.String({ description: 'High-level summary of the memory' }),
        content: Type.String({ description: 'The full, detailed information to persist' }),
    }),
});

const getMemoryParameters = Type.Object({
    type: memoryType,
    name: Type.String({ description: 'Unique name of the memory to retrieve' }),
});

const listMemoriesParameters = Type.Object({
    type: memoryType,
});

const deleteMemoryParameters = Type.Object({
    type: memoryType,
    name: Type.String({ description: 'Unique name of the memory to remove' }),
});

type SaveMemoryParams = Static<typeof saveMemoryParameters>;
type GetMemoryParams = Static<typeof getMemoryParameters>;
type ListMemoriesParams = Static<typeof listMemoriesParameters>;
type DeleteMemoryParams = Static<typeof deleteMemoryParameters>;

/**
 * Creates memory tools for a specific root directory.
 */
export function createMemoryTools(rootDir: string) {
    const repository = new FileSystemMemoryRepository(rootDir);
    const memoryService = new MemoryService(repository);

    return [
        defineTool({
            name: 'save_memory',
            label: 'Save Memory',
            description: 'Store or update long-term knowledge (semantic) or experiences (episodic).',
            parameters: saveMemoryParameters,
            execute: async (_toolCallId, params: SaveMemoryParams) => {
                const result = await memoryService.saveMemory(params.type, params.dto);
                return {
                    content: [{ type: 'text' as const, text: JSON.stringify(result) }],
                    details: {},
                };
            },
        }),
        defineTool({
            name: 'get_memory',
            label: 'Get Memory',
            description: 'Fetch a specific memory entry by name.',
            parameters: getMemoryParameters,
            execute: async (_toolCallId, params: GetMemoryParams) => {
                const memory = await memoryService.getMemory(params.type, params.name);
                return {
                    content: [{ type: 'text' as const, text: memory ? JSON.stringify(memory) : 'Memory not found' }],
                    details: {},
                };
            },
        }),
        defineTool({
            name: 'list_memories',
            label: 'List Memories',
            description: 'List all stored memories of a specific type.',
            parameters: listMemoriesParameters,
            execute: async (_toolCallId, params: ListMemoriesParams) => {
                const memories = await memoryService.listMemories(params.type);
                return {
                    content: [{ type: 'text' as const, text: JSON.stringify(memories) }],
                    details: {},
                };
            },
        }),
        defineTool({
            name: 'delete_memory',
            label: 'Delete Memory',
            description: 'Remove a memory entry by name.',
            parameters: deleteMemoryParameters,
            execute: async (_toolCallId, params: DeleteMemoryParams) => {
                await memoryService.deleteMemory(params.type, params.name);
                return {
                    content: [{ type: 'text' as const, text: 'Memory deleted successfully' }],
                    details: {},
                };
            },
        }),
    ];
}

/**
 * Memory extension for Pi, providing tools for persisting and retrieving
 * semantic (factual) and episodic (experience-based) memories.
 */
export default function (pi: ExtensionAPI, options: MemoryExtensionOptions = {}) {
    const rootDir = options.rootDir || path.join(process.cwd(), '.pi');
    const tools = createMemoryTools(rootDir);

    for (const tool of tools) {
        pi.registerTool(tool);
    }
}

export { FileSystemMemoryRepository, MemoryService };
