import { Type } from 'typebox';
import { describe, expect, it } from 'vitest';
import { DefaultToolRegistry } from '../src/infrastructure/DefaultToolRegistry.js';

describe('DefaultToolRegistry', () => {
    it('should register and retrieve a tool', async () => {
        const registry = new DefaultToolRegistry();
        const mockTool = {
            name: 'test-tool',
            description: 'A test tool',
            inputSchema: Type.Object({ param: Type.String() }),
            execute: async (input: { param: string }) => `Hello ${input.param}`,
        };

        registry.register(mockTool);
        expect(registry.getTool('test-tool')).toBe(mockTool);
        expect(registry.listTools()).toContain(mockTool);
    });

    it('should execute a tool with valid arguments', async () => {
        const registry = new DefaultToolRegistry();
        const mockTool = {
            name: 'test-tool',
            description: 'A test tool',
            inputSchema: Type.Object({ param: Type.String() }),
            execute: async (input: { param: string }) => `Hello ${input.param}`,
        };

        registry.register(mockTool);
        const result = await registry.executeTool('test-tool', { param: 'World' });
        expect(result).toBe('Hello World');
    });

    it('should throw error for non-existent tool', async () => {
        const registry = new DefaultToolRegistry();
        await expect(registry.executeTool('unknown', {})).rejects.toThrow("Tool 'unknown' not found in registry.");
    });

    it('should handle identity in executeTool', async () => {
        const registry = new DefaultToolRegistry();
        const mockTool = {
            name: 'test-tool',
            description: 'A test tool',
            inputSchema: Type.Object({ param: Type.String() }),
            execute: async (input: { param: string }) => `Hello ${input.param}`,
        };

        registry.register(mockTool);
        const mockIdentity = { id: 'user-1', name: 'User', roles: ['tool:execute'], attributes: {} };
        const result = await registry.executeTool('test-tool', { param: 'World' }, mockIdentity);
        expect(result).toBe('Hello World');
    });

    it('should reject an identity without tool permission', async () => {
        const registry = new DefaultToolRegistry();
        const mockTool = {
            name: 'test-tool',
            description: 'A test tool',
            inputSchema: Type.Object({ param: Type.String() }),
            execute: async (input: { param: string }) => `Hello ${input.param}`,
        };

        registry.register(mockTool);
        const mockIdentity = { id: 'user-2', name: 'User', roles: ['guest'], attributes: {} };

        await expect(registry.executeTool('test-tool', { param: 'World' }, mockIdentity)).rejects.toThrow(
            "Identity 'user-2' is not authorized to execute tool 'test-tool'.",
        );
    });
});
