import type { SubAgent } from "./sub-agent.js";
import type { SubAgentSession } from "./sub-agent-session.js";

import { SubAgentEventType } from "./sub-agent-session.js";

// Defines the mechanism for creating and managing a task using a specific sub-agent's configuration.
export interface ISubAgentExecutor {
  createSession(agent: SubAgent, task: string, onUpdate?: (event: { type: SubAgentEventType, message: string }) => void): Promise<SubAgentSession>;
}
