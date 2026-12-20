import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { SubAgentCommand } from './application/sub-agent-commands.js';
import { InputHandler } from './application/sub-agent-handlers.js';
import { listSubAgentsTool, subagentTool } from './application/sub-agent-tools.js';
import { createSubAgentService } from './infrastructure/sub-agent-factory.js';
import { subAgentMessageRenderer } from './infrastructure/sub-agent-message-renderer.js';

export * from './application/planning-sub-agent.js';
export { SubAgentService } from './application/sub-agent-service.js';
export type { SubAgentServiceConfig, SubAgentServiceContext } from './domain/config.js';
export { assertResourceName, findProjectRoot, resolveWithin } from './utils.js';
export { createSubAgentService };

// Initializes the sub-agents extension by registering renderers, commands, tools, and input handlers.
export default async function (pi: ExtensionAPI) {
    pi.registerMessageRenderer('subagent', subAgentMessageRenderer);

    // Register dynamic commands for each sub-agent to enable /subagent:name autocomplete
    let initService: ReturnType<typeof createSubAgentService> | undefined;
    try {
        initService = createSubAgentService({});
        const agents = await initService.listSubAgents();
        const registeredHandles = new Set<string>();

        for (const agent of agents) {
            const handle = agent.name
                .toLowerCase()
                .replace(/[^a-z0-9_-]+/g, '-')
                .replace(/^-+|-+$/g, '');
            if (!handle) {
                console.warn(`[subagents] Skipping agent "${agent.name}" because it has an invalid handle.`);
                continue;
            }
            if (registeredHandles.has(handle)) {
                console.warn(
                    `[subagents] Skipping agent "${agent.name}" because handle "${handle}" is already registered.`,
                );
                continue;
            }

            pi.registerCommand(`subagent:${handle}`, SubAgentCommand(pi, agent, handle));
            registeredHandles.add(handle);
        }

        // Register a general command to list all available sub-agents.
        pi.registerCommand('subagents', {
            description: 'List all available sub-agents',
            handler: async (_args, _ctx) => {
                const list = agents.map((a) => `- \`${a.name}\`: ${a.description}`).join('\n');
                await pi.sendMessage({
                    content: `Available sub-agents:\n\n${list}`,
                    display: true,
                    customType: 'subagents',
                    details: {},
                });
            },
        });
    } catch (e) {
        console.error(`[subagents] Failed to register dynamic commands: ${e}`);
    } finally {
        await initService?.dispose();
    }

    pi.on('input', (event, ctx) => InputHandler(event, ctx, pi));

    pi.registerTool(subagentTool);
    pi.registerTool(listSubAgentsTool);
}
