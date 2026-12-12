/**
 * Defines the structure and requirements for a tool that can be executed by an agent.
 */
export interface Tool<TArgs = any, TResult = any> {
  readonly name: string;
  readonly description: string;
  readonly label?: string;
  readonly argsSchema?: object;
  readonly parameters?: object;
  execute(args: TArgs): Promise<TResult>;
}

/**
 * Defines the interface for managing and retrieving tools.
 */
export interface ToolRegistry {
  registerTool(tool: Tool): void;
  getTool(name: string): Tool | undefined;
  listTools(): Tool[];
}
