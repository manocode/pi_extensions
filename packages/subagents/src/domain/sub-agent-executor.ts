import type { SubAgent } from './sub-agent.js';
import type { AgentCallContext, SubAgentEventType, SubAgentSession } from './sub-agent-session.js';

// Defines the mechanism for creating and managing a task using a specific sub-agent's configuration.
export interface SubAgentExecutor {
    createSession(
        agent: SubAgent,
        task: string,
        options?: {
            onUpdate?: (event: { type: SubAgentEventType; message: string }) => void;
            identityId?: string;
            context?: AgentCallContext;
        },
    ): Promise<SubAgentSession>;
}
