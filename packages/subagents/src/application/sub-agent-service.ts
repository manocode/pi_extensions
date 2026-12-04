import type { ISubAgentRepository } from "../domain/sub-agent-repo.js";
import type { SubAgent } from "../domain/sub-agent.js";
import type { ISubAgentExecutor } from "../domain/sub-agent-executor.js";
import { SubAgentSession, SubAgentEventType } from "../domain/sub-agent-session.js";

// Coordinates the discovery, retrieval, and execution of specialized sub-agents.
export class SubAgentService {
  private readonly activeSessions = new Map<string, SubAgentSession>();

  constructor(
    private readonly repo: ISubAgentRepository,
    private readonly executor: ISubAgentExecutor
  ) {}

  async callSubAgent(type: string, task: string, onUpdate?: (message: string) => void): Promise<string> {
    const { session } = await this.startSubAgent(type, task);
    
    if (onUpdate) {
      session.on(SubAgentEventType.UPDATE, onUpdate);
    }

    const result = session.getLastResponse() ?? "";
    await session.dispose();
    return result;
  }

  async startSubAgent(type: string, task: string): Promise<{ sessionId: string, session: SubAgentSession }> {
    const agent = await this.repo.findById(type);
    if (!agent) {
      throw new Error(`Sub-agent of type '${type}' not found in .pi/subagents/`);
    }

    const session = await this.executor.createSession(agent, task);
    const sessionId = `${type}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    this.activeSessions.set(sessionId, session);
    
    return { sessionId, session };
  }

  async steerSubAgent(sessionId: string, prompt: string): Promise<string> {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error(`No active sub-agent session found with ID '${sessionId}'`);
    }
    return session.sendPrompt(prompt);
  }

  async stopSubAgent(sessionId: string): Promise<void> {
    const session = this.activeSessions.get(sessionId);
    if (session) {
      await session.dispose();
      this.activeSessions.delete(sessionId);
    }
  }

  async listSubAgents(): Promise<SubAgent[]> {
    return this.repo.findAll();
  }
}
