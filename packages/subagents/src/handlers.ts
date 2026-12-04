import type { InputEvent, ExtensionAPI, ExtensionCommandContext, ExtensionContext,ExtensionHandler,InputEventResult } from "@earendil-works/pi-coding-agent";
import { createSubAgentService } from "./subagent.js";

export async function SubagentCommandHandler(args: string, ctx: ExtensionCommandContext, pi: ExtensionAPI, handle: string) {
  if (!args) {
    ctx.ui.notify(`Usage: /subagent:${handle} [task]`, "info");
    return;
  }
  await handleSubAgentCall(handle, args, ctx, pi);
}

// --- Mention Grammar ---
const SLASH_SUBAGENT_SEND = /^\/subagent:([\w-]+)\s+([\s\S]+)$/;

function parseSlashSubagent(text: string) {
  const match = SLASH_SUBAGENT_SEND.exec(text);
  if (!match) return null;
  const message = match[2].trim();
  return message ? { handle: match[1], message } : null;
}

export async function InputHandler(event: InputEvent, ctx: ExtensionContext, pi: ExtensionAPI) {
  // Try /subagent:mention
  const slashMention = parseSlashSubagent(event.text);
  if (slashMention) {
    return await handleSubAgentCall(slashMention.handle, slashMention.message, ctx, pi);
  }
  return { action: "continue" as const };
}

export async function handleSubAgentCall(subAgentType: string, task: string, ctx: ExtensionContext | ExtensionCommandContext, pi: ExtensionAPI) {
  try {
    const service = createSubAgentService(ctx);
    const result = await service.callSubAgent(subAgentType, task, (msg) => {
    ctx.ui.notify(msg, "info");
    });

    await pi.sendMessage({
    customType: "subagent",
    content: result,
    display: true,
    details: { subAgentType },
    }, { triggerTurn: false });

    return { action: "handled" as const };
  } catch (e: any) {
    ctx.ui.notify(`Sub-agent error: ${e.message}`, "error");
    return { action: "handled" as const };
  }
}