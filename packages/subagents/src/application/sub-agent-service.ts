import type { ISubAgentRepository } from "../domain/sub-agent-repo.js";
import type { SubAgent } from "../domain/sub-agent.js";
import type { ISubAgentExecutor } from "../domain/sub-agent-executor.js";
import { SubAgentSession, SubAgentEventType } from "../domain/sub-agent-session.js";
import { SessionManager } from "./session-manager.js";
import { SubAgentServiceConfig, DEFAULT_SUB_AGENT_CONFIG } from "../domain/config.js";
import { SubAgentNotFoundException, SubAgentSessionNotFoundException } from "../domain/errors.js";

/**
 * Coordinates the discovery, retrieval, and execution of specialized sub-agents.
 */
export class SubAgentService {
  private readonly sessionManager: SessionManager;

  constructor(
    private readonly repo: ISubAgentRepository,
    private readonly executor: ISubAgentExecutor,
    config: SubAgentServiceConfig = DEFAULT_SUB_AGENT_CONFIG
  ) {
    this.sessionManager = new SessionManager(config);
  }

  // Executes a task using a sub-agent and cleans up the session immediately.
  async callSubAgent(type: string, task: string, onUpdate?: (event: { type: SubAgentEventType, message: string }) => void): Promise<string> {
    const { sessionId, session } = await this.startSubAgent(type, task, onUpdate);
    const result = session.getLastResponse() ?? "";
    await this.sessionManager.delete(sessionId);
    return result;
  }

  // Initiates a sub-agent session for a given task.
  async startSubAgent(type: string, task: string, onUpdate?: (event: { type: SubAgentEventType, message: string }) => void): Promise<{ sessionId: string, session: SubAgentSession }> {
    const agent = await this.repo.findById(type);
    if (!agent) {
      throw new SubAgentNotFoundException(type);
    }

    const session = await this.executor.createSession(agent, task, onUpdate);
    const sessionId = `${type}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    this.sessionManager.set(sessionId, session);
    
    return { sessionId, session };
  }

  // Sends an additional prompt to an active sub-agent session.
  async steerSubAgent(sessionId: string, prompt: string): Promise<string> {
    const session = this.sessionManager.get(sessionId);
    if (!session) {
      throw new SubAgentSessionNotFoundException(sessionId);
    }
    return session.sendPrompt(prompt);
  }

  // Terminates and removes a sub-agent session.
  async stopSubAgent(sessionId: string): Promise<void> {
    await this.sessionManager.delete(sessionId);
  }

  // Retrieves all available sub-agents from the repository.
  async listSubAgents(): Promise<SubAgent[]> {
    return this.repo.findAll();
  }

  // Cleans up all active sub-agent sessions.
  async dispose(): Promise<void> {
    await this.sessionManager.dispose();
  }
}
