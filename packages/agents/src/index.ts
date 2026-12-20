import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { AgentCommand } from './application/agent-commands.js';
import { InputHandler } from './application/agent-handlers.js';
import { agentTool, listAgentsTool } from './application/agent-tools.js';
import { createAgentService } from './infrastructure/agent-factory.js';
import { agentMessageRenderer } from './infrastructure/agent-message-renderer.js';

export { findProjectRoot } from '@pi-extensions/settings';
export { AgentService } from './application/agent-service.js';
export * from './application/planning-agent.js';
export type { AgentServiceConfig, AgentServiceContext } from './domain/config.js';
export { LayeredAgentRepository } from './infrastructure/layered-agent-repo.js';
export { assertResourceName, resolveWithin } from './utils.js';
export { createAgentService };

// Initializes the agents extension by registering renderers, commands, tools, and input handlers.
export default async function (pi: ExtensionAPI) {
    pi.registerMessageRenderer('agent', agentMessageRenderer);

    // Register dynamic commands for each agent to enable /agent:name autocomplete
    let initService: ReturnType<typeof createAgentService> | undefined;
    try {
        initService = createAgentService({});
        const agents = await initService.listAgents();
        const registeredHandles = new Set<string>();

        for (const agent of agents) {
            const handle = agent.name
                .toLowerCase()
                .replace(/[^a-z0-9_-]+/g, '-')
                .replace(/^-+|-+$/g, '');
            if (!handle) {
                console.warn(`[agents] Skipping agent "${agent.name}" because it has an invalid handle.`);
                continue;
            }
            if (registeredHandles.has(handle)) {
                console.warn(
                    `[agents] Skipping agent "${agent.name}" because handle "${handle}" is already registered.`,
                );
                continue;
            }

            pi.registerCommand(`agent:${handle}`, AgentCommand(pi, agent, handle));
            registeredHandles.add(handle);
        }

        // Register a general command to list all available agents.
        pi.registerCommand('agents', {
            description: 'List all available agents',
            handler: async (_args, _ctx) => {
                const list = agents.map((a) => `- \`${a.name}\`: ${a.description}`).join('\n');
                await pi.sendMessage({
                    content: `Available agents:\n\n${list}`,
                    display: true,
                    customType: 'agents',
                    details: {},
                });
            },
        });
    } catch (e) {
        console.error(`[agents] Failed to register dynamic commands: ${e}`);
    } finally {
        await initService?.dispose();
    }

    pi.on('input', (event, ctx) => InputHandler(event, ctx, pi));

    pi.registerTool(agentTool);
    pi.registerTool(listAgentsTool);
}
