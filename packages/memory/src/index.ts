import { Type } from "typebox";
import * as path from 'node:path';
import { MemoryService } from './application/services/memory.service.js';
import { FileSystemMemoryRepository } from './infrastructure/persistence/fs-memory-repository.js';

/**
 * Memory extension for Pi, providing tools for persisting and retrieving
 * semantic (factual) and episodic (experience-based) memories.
 */
export default function (pi: any) {
    // Initialize the memory system relative to the .pi directory
    const rootDir = path.join(process.cwd(), '.pi');
    const repository = new FileSystemMemoryRepository(rootDir);
    const memoryService = new MemoryService(repository);

    /**
     * Saves a new memory entry or updates an existing one.
     */
    pi.registerTool({
        name: "save_memory",
        label: "Save Memory",
        description: "Saves a new memory entry or updates an existing one.",
        parameters: Type.Object({
            type: Type.Union([Type.Literal('semantic'), Type.Literal('episodic')]),
            dto: Type.Object({
                name: Type.String({ description: "Name of the memory" }),
                description: Type.String({ description: "Brief summary of the memory" }),
                content: Type.String({ description: "Detailed content of the memory" }),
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
    });

    /**
     * Retrieves a specific memory entry by name.
     */
    pi.registerTool({
        name: "get_memory",
        label: "Get Memory",
        description: "Retrieves a specific memory entry by name.",
        parameters: Type.Object({
            type: Type.Union([Type.Literal('semantic'), Type.Literal('episodic')]),
            name: Type.String({ description: "The name of the memory" }),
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
    });

    /**
     * Lists all memories of a given type.
     */
    pi.registerTool({
        name: "list_memories",
        label: "List Memories",
        description: "Lists all memories of a given type.",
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
    });

    /**
     * Deletes a memory entry.
     */
    pi.registerTool({
        name: "delete_memory",
        label: "Delete Memory",
        description: "Deletes a memory entry.",
        parameters: Type.Object({
            type: Type.Union([Type.Literal('semantic'), Type.Literal('episodic')]),
            name: Type.String({ description: "The name of the memory" }),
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
    });
}

export { MemoryService, FileSystemMemoryRepository };
