import type { RegisteredCommand, ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { SubagentCommandHandler } from "./sub-agent-handlers.js";
import type { SubAgent } from "../domain/sub-agent.js";

// Creates a Pi command configuration for a specific sub-agent.
export function SubAgentCommand(pi: ExtensionAPI, agent: SubAgent, handle: string) {
  return {
    description: agent.description,
    handler: async (args, ctx) => SubagentCommandHandler(args, ctx, pi, handle),
  };
}