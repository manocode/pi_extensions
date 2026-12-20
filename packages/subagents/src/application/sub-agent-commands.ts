import type { ExtensionAPI, ExtensionCommandContext } from '@earendil-works/pi-coding-agent';
import type { SubAgent } from '../domain/sub-agent.js';
import { SubagentCommandHandler } from './sub-agent-handlers.js';

// Creates a Pi command configuration for a specific sub-agent.
export function SubAgentCommand(pi: ExtensionAPI, agent: SubAgent, handle: string) {
    return {
        description: agent.description,
        handler: async (args: string, ctx: ExtensionCommandContext) => SubagentCommandHandler(args, ctx, pi, handle),
    };
}
