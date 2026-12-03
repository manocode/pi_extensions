import type { ISubAgentRepository } from "../domain/sub-agent-repo.js";
import type { SubAgent } from "../domain/sub-agent.js";
import type { ISubAgentExecutor } from "../domain/sub-agent-executor.js";

// Coordinates the discovery, retrieval, and execution of specialized sub-agents.
export class SubAgentService {
  constructor(
    private readonly repo: ISubAgentRepository,
    private readonly executor: ISubAgentExecutor
  ) {}

  async callSubAgent(type: string, task: string, onUpdate?: (message: string) => void): Promise<string> {
    const agent = await this.repo.findById(type);
    if (!agent) {
      throw new Error(`Sub-agent of type '${type}' not found in .pi/subagents/`);
    }

    return this.executor.execute(agent, task, onUpdate);
  }

  async listSubAgents(): Promise<SubAgent[]> {
    return this.repo.findAll();
  }
}
