import { type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { join } from "node:path";
import { FileSubAgentRepository } from "./infrastructure/file-sub-agent-repo.js";
import { PiSubAgentExecutor } from "./infrastructure/pi-sub-agent-executor.js";
import { SubAgentService } from "./application/sub-agent-service.js";

export default function (pi: ExtensionAPI) {
  pi.registerTool({
    name: "subagent_call",
    label: "Call Sub-Agent",
    description: "Call a specialized sub-agent to perform a task. Use this when you need specific expertise defined in the project's sub-agents directory.",
    parameters: Type.Object({
      type: Type.String({ description: "The type/name of the sub-agent (e.g., 'security-expert')" }),
      task: Type.String({ description: "The task for the sub-agent to perform" }),
    }),
    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      console.log(`[subagents] Calling sub-agent: ${params.type} with task: ${params.task}`);
      const cwd = (ctx as any).cwd || process.cwd();
      const repo = new FileSubAgentRepository(join(cwd, ".pi", "subagents"));
      
      // Try to extract the current model from context to ensure sub-agent uses the same one
      const currentModel = (ctx as any).model || (ctx as any).modelId;
      const executor = new PiSubAgentExecutor(cwd, currentModel);
      const service = new SubAgentService(repo, executor);

      try {
        const result = await service.callSubAgent(params.type, params.task);
        console.log(`[subagents] Sub-agent result: ${result.substring(0, 100)}...`);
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
      const cwd = (ctx as any).cwd || process.cwd();
      const repo = new FileSubAgentRepository(join(cwd, ".pi", "subagents"));
      
      const currentModel = (ctx as any).model || (ctx as any).modelId;
      const service = new SubAgentService(repo, new PiSubAgentExecutor(cwd, currentModel));

      try {
        const list = await service.listSubAgents();
        return {
          content: [{ type: "text", text: list.length > 0 ? list.join("\n") : "No sub-agents found." }],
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
