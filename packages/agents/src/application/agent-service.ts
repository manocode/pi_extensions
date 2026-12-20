import type { TelemetryClient } from '@pi-extensions/observability';
import type { Agent } from '../domain/agent.js';
import type { AgentExecutor } from '../domain/agent-executor.js';
import type { AgentRepository } from '../domain/agent-repo.js';
import type { AgentCallContext, AgentEventType, AgentSession } from '../domain/agent-session.js';
import { type AgentServiceConfig, DEFAULT_AGENT_CONFIG } from '../domain/config.js';
import { AgentNotFoundException, AgentQuotaError, AgentSessionNotFoundException } from '../domain/errors.js';
import { PiAgentSession } from '../infrastructure/pi-agent-session.js';
import { globalSessionLimiter } from './global-session-limiter.js';
import { SessionManager } from './session-manager.js';

/**
 * Coordinates the discovery, retrieval, and execution of specialized agents.
 */
export class AgentService {
    private readonly sessionManager: SessionManager;
    private readonly maxSessions: number;

    constructor(
        private readonly repo: AgentRepository,
        private readonly executor: AgentExecutor,
        private readonly telemetry: TelemetryClient,
        config: AgentServiceConfig = DEFAULT_AGENT_CONFIG,
    ) {
        this.sessionManager = new SessionManager(config, () => globalSessionLimiter.release());
        this.maxSessions = config.maxConcurrentSessions ?? DEFAULT_AGENT_CONFIG.maxConcurrentSessions;
    }

    // Executes a task using an agent and cleans up the session immediately.
    async callAgent(
        type: string,
        task: string,
        onUpdate?: (event: { type: AgentEventType; message: string }) => void,
        identityId?: string,
        parentContext?: AgentCallContext,
    ): Promise<string> {
        const startTime = new Date();
        const span = this.telemetry.startSpan(`callAgent:${type}`, { attributes: { taskLength: task.length } });
        let sessionId: string | undefined;
        try {
            const currentContext: AgentCallContext = {
                agentId: type,
                depth: (parentContext?.depth ?? 0) + 1,
                parentAgentId: parentContext?.breadcrumbs[parentContext?.breadcrumbs.length - 1],
                breadcrumbs: [...(parentContext?.breadcrumbs ?? []), type],
            };

            const started = await this.startAgent(type, task, onUpdate, identityId, currentContext);
            sessionId = started.sessionId;
            const result = started.session.getLastResponse() ?? '';

            const endTime = new Date();
            const durationMs = endTime.getTime() - startTime.getTime();

            if (started.session instanceof PiAgentSession) {
                started.session.metrics = {
                    durationMs,
                    startTime,
                    endTime,
                };
            }

            return result;
        } finally {
            if (sessionId) {
                try {
                    await this.sessionManager.delete(sessionId);
                } catch {
                    // Cleanup failures must not mask the original execution error.
                }
            }
            this.telemetry.endSpan(span);
        }
    }

    // Initiates an agent session for a given task.
    async startAgent(
        type: string,
        task: string,
        onUpdate?: (event: { type: AgentEventType; message: string }) => void,
        identityId?: string,
        context?: AgentCallContext,
    ): Promise<{ sessionId: string; session: AgentSession }> {
        const agent = await this.repo.findById(type);
        if (!agent) {
            throw new AgentNotFoundException(type);
        }

        if (this.sessionManager.getActiveSessionCount() >= this.maxSessions) {
            throw new AgentQuotaError(this.maxSessions);
        }

        if (!globalSessionLimiter.tryAcquire()) {
            throw new AgentQuotaError(globalSessionLimiter.getActiveCount());
        }

        try {
            const session = await this.executor.createSession(agent, task, { onUpdate, identityId, context });
            const sessionId = `${type}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
            this.sessionManager.set(sessionId, session);

            return { sessionId, session };
        } catch (error) {
            globalSessionLimiter.release();
            throw error;
        }
    }

    // Sends an additional prompt to an active agent session.
    async steerAgent(sessionId: string, prompt: string): Promise<string> {
        const session = this.sessionManager.get(sessionId);
        if (!session) {
            throw new AgentSessionNotFoundException(sessionId);
        }
        return session.sendPrompt(prompt);
    }

    // Terminates and removes an agent session.
    async stopAgent(sessionId: string): Promise<void> {
        await this.sessionManager.delete(sessionId);
    }

    // Retrieves all available agents from the repository.
    async listAgents(): Promise<Agent[]> {
        return this.repo.findAll();
    }

    // Cleans up all active agent sessions.
    async dispose(): Promise<void> {
        await this.sessionManager.dispose();
    }
}
