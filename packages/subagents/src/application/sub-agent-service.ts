import type { TelemetryClient } from '@pi-extensions/observability';
import { DEFAULT_SUB_AGENT_CONFIG, type SubAgentServiceConfig } from '../domain/config.js';
import { SubAgentNotFoundException, SubAgentQuotaError, SubAgentSessionNotFoundException } from '../domain/errors.js';
import type { SubAgent } from '../domain/sub-agent.js';
import type { SubAgentExecutor } from '../domain/sub-agent-executor.js';
import type { SubAgentRepository } from '../domain/sub-agent-repo.js';
import type { AgentCallContext, SubAgentEventType, SubAgentSession } from '../domain/sub-agent-session.js';
import { PiSubAgentSession } from '../infrastructure/pi-sub-agent-session.js';
import { globalSessionLimiter } from './global-session-limiter.js';
import { SessionManager } from './session-manager.js';

/**
 * Coordinates the discovery, retrieval, and execution of specialized sub-agents.
 */
export class SubAgentService {
    private readonly sessionManager: SessionManager;
    private readonly maxSessions: number;

    constructor(
        private readonly repo: SubAgentRepository,
        private readonly executor: SubAgentExecutor,
        private readonly telemetry: TelemetryClient,
        config: SubAgentServiceConfig = DEFAULT_SUB_AGENT_CONFIG,
    ) {
        this.sessionManager = new SessionManager(config, () => globalSessionLimiter.release());
        this.maxSessions = config.maxConcurrentSessions ?? DEFAULT_SUB_AGENT_CONFIG.maxConcurrentSessions;
    }

    // Executes a task using a sub-agent and cleans up the session immediately.
    async callSubAgent(
        type: string,
        task: string,
        onUpdate?: (event: { type: SubAgentEventType; message: string }) => void,
        identityId?: string,
        parentContext?: AgentCallContext,
    ): Promise<string> {
        const startTime = new Date();
        const span = this.telemetry.startSpan(`callSubAgent:${type}`, { attributes: { taskLength: task.length } });
        let sessionId: string | undefined;
        try {
            const currentContext: AgentCallContext = {
                agentId: type,
                depth: (parentContext?.depth ?? 0) + 1,
                parentAgentId: parentContext?.breadcrumbs[parentContext?.breadcrumbs.length - 1],
                breadcrumbs: [...(parentContext?.breadcrumbs ?? []), type],
            };

            const started = await this.startSubAgent(type, task, onUpdate, identityId, currentContext);
            sessionId = started.sessionId;
            const result = started.session.getLastResponse() ?? '';

            const endTime = new Date();
            const durationMs = endTime.getTime() - startTime.getTime();

            if (started.session instanceof PiSubAgentSession) {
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

    // Initiates a sub-agent session for a given task.
    async startSubAgent(
        type: string,
        task: string,
        onUpdate?: (event: { type: SubAgentEventType; message: string }) => void,
        identityId?: string,
        context?: AgentCallContext,
    ): Promise<{ sessionId: string; session: SubAgentSession }> {
        const agent = await this.repo.findById(type);
        if (!agent) {
            throw new SubAgentNotFoundException(type);
        }

        if (this.sessionManager.getActiveSessionCount() >= this.maxSessions) {
            throw new SubAgentQuotaError(this.maxSessions);
        }

        if (!globalSessionLimiter.tryAcquire()) {
            throw new SubAgentQuotaError(globalSessionLimiter.getActiveCount());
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
