import type { RegisteredCommand, ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { SubagentCommandHandler } from "./handlers.js";
import type { SubAgent } from "./domain/sub-agent.js";

export function SubAgentCommand(pi: ExtensionAPI, agent: SubAgent, handle: string) {
  return {
    description: agent.description,
    handler: async (args, ctx) => SubagentCommandHandler(args, ctx, pi, handle),
  };
}