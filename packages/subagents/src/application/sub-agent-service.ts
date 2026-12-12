import type { ISubAgentRepository } from "../domain/sub-agent-repo.js";
import type { SubAgent } from "../domain/sub-agent.js";
import type { ISubAgentExecutor } from "../domain/sub-agent-executor.js";
import { SubAgentSession, SubAgentEventType, type AgentCallContext } from "../domain/sub-agent-session.js";
import { PiSubAgentSession } from "../infrastructure/pi-sub-agent-session.js";
import { SessionManager } from "./session-manager.js";
import { SubAgentServiceConfig, DEFAULT_SUB_AGENT_CONFIG } from "../domain/config.js";
import { SubAgentNotFoundException, SubAgentSessionNotFoundException, SubAgentQuotaError } from "../domain/errors.js";
import { TelemetryClient } from "@pi-extensions/observability";

/**
 * Coordinates the discovery, retrieval, and execution of specialized sub-agents.
 */
export class SubAgentService {
  private readonly sessionManager: SessionManager;
  private readonly maxSessions: number;

  constructor(
    private readonly repo: ISubAgentRepository,
    private readonly executor: ISubAgentExecutor,
    private readonly telemetry: TelemetryClient,
    config: SubAgentServiceConfig = DEFAULT_SUB_AGENT_CONFIG
  ) {
    this.sessionManager = new SessionManager(config);
    this.maxSessions = config.maxConcurrentSessions ?? DEFAULT_SUB_AGENT_CONFIG.maxConcurrentSessions;
  }

  // Executes a task using a sub-agent and cleans up the session immediately.
  async callSubAgent(type: string, task: string, onUpdate?: (event: { type: SubAgentEventType, message: string }) => void, identityId?: string, parentContext?: AgentCallContext): Promise<string> {
    const startTime = new Date();
    const span = this.telemetry.startSpan(`callSubAgent:${type}`, { attributes: { task } });
    try {
      const currentContext: AgentCallContext = {
        agentId: type,
        depth: (parentContext?.depth ?? 0) + 1,
        parentAgentId: parentContext?.breadcrumbs[parentContext?.breadcrumbs.length - 1],
        breadcrumbs: [...(parentContext?.breadcrumbs ?? []), type],
      };

      const { sessionId, session } = await this.startSubAgent(type, task, onUpdate, identityId, currentContext);
      const result = session.getLastResponse() ?? "";
      
      const endTime = new Date();
      const durationMs = endTime.getTime() - startTime.getTime();
      
      if (session instanceof PiSubAgentSession) {
        session.metrics = {
          durationMs,
          startTime,
          endTime,
        };
      }

      await this.sessionManager.delete(sessionId);
      return result;
    } finally {
      this.telemetry.endSpan(span);
    }
  }

  // Initiates a sub-agent session for a given task.
  async startSubAgent(type: string, task: string, onUpdate?: (event: { type: SubAgentEventType, message: string }) => void, identityId?: string, context?: AgentCallContext): Promise<{ sessionId: string, session: SubAgentSession }> {
    const agent = await this.repo.findById(type);
    if (!agent) {
      throw new SubAgentNotFoundException(type);
    }

    if (this.sessionManager.getActiveSessionCount() >= this.maxSessions) {
      throw new SubAgentQuotaError(this.maxSessions);
    }

    const session = await this.executor.createSession(agent, task, { onUpdate, identityId, context });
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
