import type { ExtensionAPI, ExtensionCommandContext } from '@earendil-works/pi-coding-agent';
import type { Agent } from '../domain/agent.js';
import { AgentCommandHandler } from './agent-handlers.js';

// Creates a Pi command configuration for a specific agent.
export function AgentCommand(pi: ExtensionAPI, agent: Agent, handle: string) {
    return {
        description: agent.description,
        handler: async (args: string, ctx: ExtensionCommandContext) => AgentCommandHandler(args, ctx, pi, handle),
    };
}
