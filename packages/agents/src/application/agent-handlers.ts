import type {
    ExtensionAPI,
    ExtensionCommandContext,
    ExtensionContext,
    InputEvent,
} from '@earendil-works/pi-coding-agent';
import { AgentEventType } from '../domain/agent-session.js';
import { createAgentService } from '../infrastructure/agent-factory.js';

// Handles the /agent command from the UI.
export async function AgentCommandHandler(
    args: string,
    ctx: ExtensionCommandContext,
    pi: ExtensionAPI,
    handle: string,
) {
    if (!args) {
        ctx.ui.notify(`Usage: /agent:${handle} [task]`, 'warning');
        return;
    }
    await handleAgentCall(handle, args, ctx, pi);
}

function errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

// --- Mention Grammar ---
const SLASH_AGENT_SEND = /^\/agent:([\w-]+)\s+([\s\S]+)$/;

// Parses /agent mention grammar from input text.
function parseSlashAgent(text: string) {
    const match = SLASH_AGENT_SEND.exec(text);
    if (!match) return null;
    const message = match[2].trim();
    return message ? { handle: match[1], message } : null;
}

// Intercepts user input to detect agent mentions.
export async function InputHandler(event: InputEvent, ctx: ExtensionContext, pi: ExtensionAPI) {
    const slashMention = parseSlashAgent(event.text);
    if (slashMention) {
        return await handleAgentCall(slashMention.handle, slashMention.message, ctx, pi);
    }
    return { action: 'continue' as const };
}

// Orchestrates the call to an agent and reports the result to the UI.
export async function handleAgentCall(
    agentType: string,
    task: string,
    ctx: ExtensionContext | ExtensionCommandContext,
    pi: ExtensionAPI,
) {
    const service = createAgentService(ctx);
    let outputBuffer = '';

    try {
        const result = await service.callAgent(agentType, task, (event) => {
            if (event.type === AgentEventType.TEXT_DELTA) {
                outputBuffer += event.message;
            } else if (event.type === AgentEventType.REASONING) {
                outputBuffer += `\n\n💭 *Reasoning*: ${event.message}\n`;
            } else if (event.type === AgentEventType.TOOL_CALL) {
                outputBuffer += `\n\n🛠️ *Tool Call*: ${event.message}\n`;
            } else {
                outputBuffer += `\n\nℹ️ *${event.type}*: ${event.message}\n`;
            }
            ctx.ui.setWidget('agent-output', [outputBuffer]);
        });

        ctx.ui.setWidget('agent-output', undefined);

        await pi.sendMessage(
            {
                customType: 'agent',
                content: result,
                display: true,
                details: { agentType },
            },
            { triggerTurn: false },
        );

        return { action: 'handled' as const };
    } catch (error: unknown) {
        ctx.ui.setWidget('agent-output', undefined);
        ctx.ui.notify(`Agent error: ${errorMessage(error)}`, 'error');
        return { action: 'handled' as const };
    } finally {
        await service.dispose();
    }
}
