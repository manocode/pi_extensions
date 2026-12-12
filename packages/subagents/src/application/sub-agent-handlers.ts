import type { InputEvent, ExtensionAPI, ExtensionCommandContext, ExtensionContext,ExtensionHandler,InputEventResult } from "@earendil-works/pi-coding-agent";
import { createSubAgentService } from "../infrastructure/sub-agent-factory.js";
import { SubAgentEventType } from "../domain/sub-agent-session.js";

// Handles the /subagent command from the UI.
export async function SubagentCommandHandler(args: string, ctx: ExtensionCommandContext, pi: ExtensionAPI, handle: string) {
  if (!args) {
    ctx.ui.notify(`Usage: /subagent:${handle} [task]`, "warning");
    return;
  }
  await handleSubAgentCall(handle, args, ctx, pi);
}

// --- Mention Grammar ---
const SLASH_SUBAGENT_SEND = /^\/subagent:([\w-]+)\s+([\s\S]+)$/;

// Parses /subagent mention grammar from input text.
function parseSlashSubagent(text: string) {
  const match = SLASH_SUBAGENT_SEND.exec(text);
  if (!match) return null;
  const message = match[2].trim();
  return message ? { handle: match[1], message } : null;
}

// Intercepts user input to detect sub-agent mentions.
export async function InputHandler(event: InputEvent, ctx: ExtensionContext, pi: ExtensionAPI) {
  const slashMention = parseSlashSubagent(event.text);
  if (slashMention) {
    return await handleSubAgentCall(slashMention.handle, slashMention.message, ctx, pi);
  }
  return { action: "continue" as const };
}

// Orchestrates the call to a sub-agent and reports the result to the UI.
export async function handleSubAgentCall(subAgentType: string, task: string, ctx: ExtensionContext | ExtensionCommandContext, pi: ExtensionAPI) {
  const service = createSubAgentService(ctx);
  let outputBuffer = "";
  
  try {
    const result = await service.callSubAgent(subAgentType, task, (event) => {
        if (event.type === SubAgentEventType.TEXT_DELTA) {
            outputBuffer += event.message;
        } else if (event.type === SubAgentEventType.REASONING) {
            outputBuffer += `\n\n💭 *Reasoning*: ${event.message}\n`;
        } else if (event.type === SubAgentEventType.TOOL_CALL) {
            outputBuffer += `\n\n🛠️ *Tool Call*: ${event.message}\n`;
        } else {
            outputBuffer += `\n\nℹ️ *${event.type}*: ${event.message}\n`;
        }
        ctx.ui.setWidget("subagent-output", [outputBuffer]);
    });

    ctx.ui.setWidget("subagent-output", undefined);

    await pi.sendMessage({
      customType: "subagent",
      content: result,
      display: true,
      details: { subAgentType },
    }, { triggerTurn: false });

    return { action: "handled" as const };
  } catch (e: any) {
    ctx.ui.setWidget("subagent-output", undefined);
    ctx.ui.notify(`Sub-agent error: ${e.message}`, "error");
    return { action: "handled" as const };
  } finally {
    await service.dispose();
  }
}