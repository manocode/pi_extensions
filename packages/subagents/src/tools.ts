import { defineTool } from "@earendil-works/pi-coding-agent";
import { createSubAgentService } from "./subagent.js";
import { Type } from "typebox";

const subagentTool = defineTool({
    name: "subagent",
    label: "Sub-Agent",
    description: "Call a specialized sub-agent to perform a task. Use this when you need specific expertise defined in the project's sub-agents directory.",
    parameters: Type.Object({
        type: Type.String({ description: "The type/name of the sub-agent (e.g., 'security-expert')" }),
        task: Type.String({ description: "The task for the sub-agent to perform" }),
    }),
    execute: async (_toolCallId, params, _signal, _onUpdate, ctx) => {
        const service = createSubAgentService(ctx);
        try {
            const result = await service.callSubAgent(params.type, params.task, (event) => {
            _onUpdate?.({ content: [{ type: "text", text: event.message }], details: undefined });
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
        } finally {
            await service.dispose();
        }
    },
});

const listSubAgentsTool = defineTool({
    name: "list_subagents",
    label: "List Sub-Agents",
    description: "List all available sub-agents defined in the project.",
    parameters: Type.Object({}),
    execute: async (_toolCallId, _params, _signal, _onUpdate, ctx) => {
        const service = createSubAgentService(ctx);
        try {
        const list = await service.listSubAgents();
        return {
            content: [{ type: "text", text: list.length > 0 ? list.map(a => a.id).join("\n") : "No sub-agents found." }],
            details: {},
        };
        } catch (e: any) {
        return {
            content: [{ type: "text", text: `Error: ${e.message}` }],
            details: {},
        };
        } finally {
            await service.dispose();
        }
    }
});

export { subagentTool, listSubAgentsTool };

