// Defines the mechanism for executing a task using a specific sub-agent's configuration.
export interface ISubAgentExecutor {
  execute(agent: { name: string, description: string, context: string }, task: string, onUpdate?: (message: string) => void): Promise<string>;
}
