import { type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { join } from "node:path";
import { Box, Text } from "@earendil-works/pi-tui";
import { FileSubAgentRepository } from "./infrastructure/file-sub-agent-repo.js";
import { PiSubAgentExecutor } from "./infrastructure/pi-sub-agent-executor.js";
import { SubAgentService } from "./application/sub-agent-service.js";
import { findProjectRoot } from "./utils.js";

// --- Mention Grammar ---
const SLASH_SUBAGENT_SEND = /^\/subagent:([\w-]+)\s+([\s\S]+)$/;

function parseSlashSubagent(text: string) {
  const match = SLASH_SUBAGENT_SEND.exec(text);
  if (!match) return null;
  const message = match[2].trim();
  return message ? { handle: match[1], message } : null;
}

export function createSubAgentService(ctx: any) {
  const cwd = ctx.cwd || process.cwd();
  const projectRoot = findProjectRoot(cwd) || cwd;
  const repo = new FileSubAgentRepository(join(projectRoot, ".pi", "subagents"));
  const currentModel = ctx.model || ctx.modelId;
  const executor = new PiSubAgentExecutor(cwd, currentModel);
  return new SubAgentService(repo, executor);
}

export default function (pi: ExtensionAPI) {
  pi.registerMessageRenderer("subagent", (message, theme: any) => {

    const subAgentType = (message.details as any)?.subAgentType ?? "sub-agent";
    const box = new Box(1, 1, (text) => theme.bg("customMessageBg", text));
    box.addChild(new Text(`${theme.bold(`[Sub-Agent: ${subAgentType}]`)}\n${message.content}`));
    return box;
  });

  pi.on("session_start", async (_event, ctx) => {
    // Dynamically register commands for each sub-agent to enable /subagent:name autocomplete
    try {
      const service = createSubAgentService(ctx);
      const agents = await service.listSubAgents();
      for (const agent of agents) {
        const handle = agent.name.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
        pi.registerCommand(`subagent:${handle}`, {
          description: agent.description,
          handler: async (args, ctx) => {
            if (!args) {
              ctx.ui.notify(`Usage: /subagent:${handle} [task]`, "info");
              return;
            }
            await handleSubAgentCall(handle, args, ctx);
          },
        });
      }
    } catch (e) {
      console.error(`[subagents] Failed to register dynamic commands: ${e}`);
    }
  });

  pi.on("input", async (event, ctx) => {
    // Try /subagent:mention
    const slashMention = parseSlashSubagent(event.text);
    if (slashMention) {
      return await handleSubAgentCall(slashMention.handle, slashMention.message, ctx);
    }

    return { action: "continue" as const };
  });

  async function handleSubAgentCall(subAgentType: string, task: string, ctx: any) {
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

  pi.registerTool({
    name: "subagent_call",
    label: "Call Sub-Agent",
    description: "Call a specialized sub-agent to perform a task. Use this when you need specific expertise defined in the project's sub-agents directory.",
    parameters: Type.Object({
      type: Type.String({ description: "The type/name of the sub-agent (e.g., 'security-expert')" }),
      task: Type.String({ description: "The task for the sub-agent to perform" }),
    }),
    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      const service = createSubAgentService(ctx);

      try {
        const result = await service.callSubAgent(params.type, params.task, (msg) => {
          _onUpdate?.({ content: [{ type: "text", text: msg }], details: undefined });
        });
        return {
          content: [{ type: "text", text: result }],
          details: {},
        };
      } catch (e: any) {
        console.error(`[subagents] Error: ${e.message}`);
        return {
          content: [{ type: "text", text: `Error: ${e.message}` }],
          details: {},
        };
      }
    },
  });

  pi.registerTool({
    name: "list_subagents",
    label: "List Sub-Agents",
    description: "List all available sub-agents defined in the project.",
    parameters: Type.Object({}),
    async execute(_toolCallId, _params, _signal, _onUpdate, ctx) {
      const service = createSubAgentService(ctx);

      try {
        const list = await service.listSubAgents();
        return {
          content: [{ type: "text", text: list.length > 0 ? list.map(a => a.name).join("\n") : "No sub-agents found." }],
          details: {},
        };
      } catch (e: any) {
        return {
          content: [{ type: "text", text: `Error: ${e.message}` }],
          details: {},
        };
      }
    },
  });
}
