import { Value } from 'typebox/value';
import { Tool, ToolRegistry } from '../domain/types.js';

/**
 * Provides a basic in-memory implementation of a tool registry.
 */
export class DefaultToolRegistry implements ToolRegistry {
  private tools = new Map<string, Tool>();

  register(tool: Tool): void {
    this.tools.set(tool.name, tool);
  }

  getTool(name: string): Tool | undefined {
    return this.tools.get(name);
  }

  listTools(): Tool[] {
    return Array.from(this.tools.values());
  }

  async executeTool(name: string, args: any): Promise<any> {
    const tool = this.getTool(name);
    if (!tool) {
      throw new Error(`Tool '${name}' not found in registry.`);
    }

    if (!Value.Check(tool.inputSchema, args)) {
      throw new Error(`Invalid arguments for tool '${name}'. Expected schema: ${JSON.stringify(tool.inputSchema)}`);
    }

    return tool.execute(args);
  }
}
