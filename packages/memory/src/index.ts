import { Type } from "typebox";
import * as path from 'node:path';
import { MemoryService } from './application/services/memory.service.js';
import { FileSystemMemoryRepository } from './infrastructure/persistence/fs-memory-repository.js';

export interface MemoryExtensionOptions {
    rootDir?: string;
}

/**
 * Creates memory tools for a specific root directory.
 */
export function createMemoryTools(rootDir: string) {
    const repository = new FileSystemMemoryRepository(rootDir);
    const memoryService = new MemoryService(repository);

    return [
        {
            name: "save_memory",
            label: "Save Memory",
            description: "Store or update long-term knowledge (semantic) or experiences (episodic).",
            parameters: Type.Object({
                type: Type.Union([Type.Literal('semantic'), Type.Literal('episodic')]),
                dto: Type.Object({
                    name: Type.String({ description: "Unique identifier for the memory" }),
                    description: Type.String({ description: "High-level summary of the memory" }),
                    content: Type.String({ description: "The full, detailed information to persist" }),
                }),
            }),
            async execute(_, params: any) {
                if (!params || !params.type || !params.dto) {
                    return {
                        content: [{ type: "text", text: "Missing required parameters: type and dto are required." }],
                        details: {},
                    };
                }
                const result = await memoryService.saveMemory(params.type, params.dto);
                return {
                    content: [{ type: "text", text: JSON.stringify(result) }],
                    details: {},
                };
            },
        },
        {
            name: "get_memory",
            label: "Get Memory",
            description: "Fetch a specific memory entry by name.",
            parameters: Type.Object({
                type: Type.Union([Type.Literal('semantic'), Type.Literal('episodic')]),
                name: Type.String({ description: "Unique name of the memory to retrieve" }),
            }),
            async execute(_, params: any) {
                if (!params || !params.type || !params.name) {
                    return {
                        content: [{ type: "text", text: "Missing required parameters: type and name are required." }],
                        details: {},
                    };
                }
                const memory = await memoryService.getMemory(params.type, params.name);
                if (!memory)
                    return {
                        content: [{ type: "text", text: "Memory not found" }],
                        details: {},
                    };
                return {
                    content: [{ type: "text", text: JSON.stringify(memory) }],
                    details: {},
                };
            },
        },
        {
            name: "list_memories",
            label: "List Memories",
            description: "List all stored memories of a specific type.",
            parameters: Type.Object({
                type: Type.Union([Type.Literal('semantic'), Type.Literal('episodic')]),
            }),
            async execute(_, params: any) {
                if (!params || !params.type) {
                    return {
                        content: [{ type: "text", text: "Missing required parameter: type is required." }],
                        details: {},
                    };
                }
                const memories = await memoryService.listMemories(params.type);
                return {
                    content: [{ type: "text", text: JSON.stringify(memories) }],
                    details: {},
                };
            },
        },
        {
            name: "delete_memory",
            label: "Delete Memory",
            description: "Remove a memory entry by name.",
            parameters: Type.Object({
                type: Type.Union([Type.Literal('semantic'), Type.Literal('episodic')]),
                name: Type.String({ description: "Unique name of the memory to remove" }),
            }),
            async execute(_, params: any) {
                if (!params || !params.type || !params.name) {
                    return {
                        content: [{ type: "text", text: "Missing required parameters: type and name are required." }],
                        details: {},
                    };
                }
                const result = await memoryService.deleteMemory(params.type, params.name);
                return {
                    content: [{ type: "text", text: result === undefined ? "Memory deleted successfully" : JSON.stringify(result) }],
                    details: {},
                };
            },
        },
    ];
}

/**
 * Memory extension for Pi, providing tools for persisting and retrieving
 * semantic (factual) and episodic (experience-based) memories.
 */
export default function (pi: any, options: MemoryExtensionOptions = {}) {
    const rootDir = options.rootDir || path.join(process.cwd(), '.pi');
    const tools = createMemoryTools(rootDir);
    
    for (const tool of tools) {
        pi.registerTool(tool);
    }
}

export { MemoryService, FileSystemMemoryRepository };
