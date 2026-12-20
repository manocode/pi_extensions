import * as path from 'node:path';
import { defineTool, type ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { type ExtensionLayout, loadExtensionLayout } from '@pi-extensions/settings';
import { type Static, Type } from 'typebox';
import { MemoryService } from './application/services/memory.service.js';
import type { MemoryRepository } from './domain/repositories/memory-repository.js';
import { FileSystemMemoryRepository } from './infrastructure/persistence/fs-memory-repository.js';
import { LayeredMemoryRepository } from './infrastructure/persistence/layered-memory-repository.js';

export interface MemoryExtensionOptions {
    /** Single scope directory that holds `memory/<type>/`. Defaults to the resolved layout. */
    rootDir?: string;
    /** Pre-resolved storage layout. Defaults to reading `.pi/settings.json`. */
    layout?: ExtensionLayout;
}

/** Storage scopes for memory tools, ordered by read precedence. */
export interface MemoryStorageOptions {
    /** Scope directories that hold `memory/<type>/`, highest precedence first. */
    readonly readBaseDirs: readonly string[];
    /** Scope directory new memories are written to. */
    readonly writeBaseDir: string;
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
 * Creates memory tools for one scope directory or for a layered set of scopes.
 */
export function createMemoryTools(target: string | MemoryStorageOptions) {
    const repository = createRepository(target);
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
    const tools = createMemoryTools(resolveStorage(options));

    for (const tool of tools) {
        pi.registerTool(tool);
    }
}

// Resolves the storage scopes from explicit options or from the project's piExtensions setting.
function resolveStorage(options: MemoryExtensionOptions): string | MemoryStorageOptions {
    if (options.rootDir) return options.rootDir;

    const layout = options.layout ?? loadExtensionLayout();
    return { readBaseDirs: layout.baseDirs, writeBaseDir: layout.writeBaseDir };
}

// Builds a repository over one scope, or over several scopes with a single write target.
function createRepository(target: string | MemoryStorageOptions): MemoryRepository {
    if (typeof target === 'string') {
        return new FileSystemMemoryRepository(target);
    }

    const writeLayer = new FileSystemMemoryRepository(target.writeBaseDir);
    // The write scope is searched first so a freshly saved entry is never shadowed by a lower layer.
    const layers: FileSystemMemoryRepository[] = [writeLayer];
    const seen = new Set([path.resolve(target.writeBaseDir)]);
    for (const baseDir of target.readBaseDirs) {
        const resolved = path.resolve(baseDir);
        if (seen.has(resolved)) continue;
        seen.add(resolved);
        layers.push(new FileSystemMemoryRepository(baseDir));
    }

    return layers.length === 1 ? writeLayer : new LayeredMemoryRepository(layers, writeLayer);
}

export { FileSystemMemoryRepository, LayeredMemoryRepository, MemoryService };
