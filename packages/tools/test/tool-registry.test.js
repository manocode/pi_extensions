import { describe, it, expect } from 'vitest';
import { Type } from 'typebox';
import { DefaultToolRegistry } from '../src/infrastructure/DefaultToolRegistry.js';
describe('DefaultToolRegistry', () => {
    it('should register and retrieve a tool', async () => {
        const registry = new DefaultToolRegistry();
        const mockTool = {
            name: 'test-tool',
            description: 'A test tool',
            inputSchema: Type.Object({ param: Type.String() }),
            execute: async (input) => `Hello ${input.param}`,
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
            execute: async (input) => `Hello ${input.param}`,
        };
        registry.register(mockTool);
        const result = await registry.executeTool('test-tool', { param: 'World' });
        expect(result).toBe('Hello World');
    });
    it('should throw error for non-existent tool', async () => {
        const registry = new DefaultToolRegistry();
        await expect(registry.executeTool('unknown', {})).rejects.toThrow("Tool 'unknown' not found in registry.");
    });
    it('should throw error for invalid arguments', async () => {
        const registry = new DefaultToolRegistry();
        const mockTool = {
            name: 'test-tool',
            description: 'A test tool',
            inputSchema: Type.Object({ param: Type.String() }),
            execute: async (input) => `Hello ${input.param}`,
        };
        registry.register(mockTool);
        await expect(registry.executeTool('test-tool', { param: 123 })).rejects.toThrow(/Invalid arguments/);
    });
});
//# sourceMappingURL=tool-registry.test.js.map