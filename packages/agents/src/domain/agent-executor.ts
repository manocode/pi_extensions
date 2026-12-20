import type { Agent } from './agent.js';
import type { AgentCallContext, AgentEventType, AgentSession } from './agent-session.js';

// Defines the mechanism for creating and managing a task using a specific agent's configuration.
export interface AgentExecutor {
    createSession(
        agent: Agent,
        task: string,
        options?: {
            onUpdate?: (event: { type: AgentEventType; message: string }) => void;
            identityId?: string;
            context?: AgentCallContext;
        },
    ): Promise<AgentSession>;
}
