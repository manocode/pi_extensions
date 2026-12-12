import { TSchema } from 'typebox';
import { Identity } from '@pi-extensions/identity';

/**
 * Defines the contract for a tool that can be executed by an agent.
 */
export interface Tool<TInput = any, TOutput = any> {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: TSchema;
  execute(input: TInput): Promise<TOutput>;
}

/**
 * Manages the lifecycle and execution of agent tools.
 */
export interface ToolRegistry {
  register(tool: Tool): void;
  getTool(name: string): Tool | undefined;
  listTools(): Tool[];
  executeTool(name: string, args: any, identity?: Identity): Promise<any>;
}
