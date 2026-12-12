import { type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { subAgentMessageRenderer } from "./infrastructure/sub-agent-message-renderer.js";
import { listSubAgentsTool, subagentTool } from "./application/sub-agent-tools.js";
import { createSubAgentService } from "./infrastructure/sub-agent-factory.js";
import { SubAgentCommand } from "./application/sub-agent-commands.js";
import { InputHandler} from "./application/sub-agent-handlers.js";
export * from "./application/planning-sub-agent.js";

export { createSubAgentService };

// Initializes the sub-agents extension by registering renderers, commands, tools, and input handlers.
export default async function (pi: ExtensionAPI) {
  pi.registerMessageRenderer("subagent", subAgentMessageRenderer);

  // Register dynamic commands for each sub-agent to enable /subagent:name autocomplete
  try {
    const service = createSubAgentService({});
    const agents = await service.listSubAgents();
    for (const agent of agents) {
      const handle = agent.name.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
      pi.registerCommand(`subagent:${handle}`, SubAgentCommand(pi, agent, handle));
    }
  } catch (e) {
    console.error(`[subagents] Failed to register dynamic commands: ${e}`);
  }

  pi.on("input", (event, ctx) => InputHandler(event, ctx, pi));

  pi.registerTool(subagentTool);
  pi.registerTool(listSubAgentsTool);
}
