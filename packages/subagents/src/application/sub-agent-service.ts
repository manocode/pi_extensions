import type { ISubAgentRepository } from "../domain/sub-agent-repo.js";
import type { ISubAgentExecutor } from "../domain/sub-agent-executor.js";

export class SubAgentService {
  constructor(
    private readonly repo: ISubAgentRepository,
    private readonly executor: ISubAgentExecutor
  ) {}

  async callSubAgent(type: string, task: string): Promise<string> {
    const agent = await this.repo.findById(type);
    if (!agent) {
      throw new Error(`Sub-agent of type '${type}' not found in .pi/subagents/`);
    }

    return this.executor.execute(agent, task);
  }

  async listSubAgents(): Promise<string[]> {
    const agents = await this.repo.findAll();
    return agents.map(a => `${a.name} (${a.description})`);
  }
}
