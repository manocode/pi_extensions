export interface ISubAgentExecutor {
  execute(agent: { name: string, description: string, context: string }, task: string, onUpdate?: (message: string) => void): Promise<string>;
}
