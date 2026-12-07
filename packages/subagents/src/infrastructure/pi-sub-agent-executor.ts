import { createAgentSession } from "@earendil-works/pi-coding-agent";
import type { ISubAgentExecutor } from "../domain/sub-agent-executor.js";
import type { SubAgent } from "../domain/sub-agent.js";
import { PiSubAgentSession } from "./pi-sub-agent-session.js";
import { TransientExecutionError } from "../domain/errors.js";
import { SubAgentEventType } from "../domain/sub-agent-session.js";

// Creates sub-agent sessions by spawning dedicated Pi agent sessions with specialized context.
export class PiSubAgentExecutor implements ISubAgentExecutor {
  constructor(
    private readonly cwd: string,
    private readonly model?: string | { id: string },
    private readonly provider?: string
  ) {}

  // Spawns a Pi agent session with sub-agent context and starts the task.
  async createSession(agent: SubAgent, task: string, onUpdate?: (event: { type: SubAgentEventType, message: string }) => void) {
    try {
      const options: { cwd: string; model?: string | { id: string }; provider?: string } = { cwd: this.cwd };
      
      // Prioritize the model defined in the sub-agent's YAML header, 
      // then fall back to the model provided by the calling agent.
      const modelValue = agent.model || this.model;
      if (modelValue) {
        options.model = modelValue;
      }
      if (this.provider) {
        options.provider = this.provider;
      }
      const { session } = await createAgentSession(options);
      
      const piSession = new PiSubAgentSession(session, agent.name);
      
      if (onUpdate) {
        piSession.on(SubAgentEventType.UPDATE, (msg) => onUpdate({ type: SubAgentEventType.UPDATE, message: msg }));
        piSession.on(SubAgentEventType.TEXT_DELTA, (delta) => onUpdate({ type: SubAgentEventType.TEXT_DELTA, message: delta }));
        piSession.on(SubAgentEventType.REASONING, (thought) => onUpdate({ type: SubAgentEventType.REASONING, message: thought }));
        piSession.on(SubAgentEventType.TOOL_CALL, (tool) => onUpdate({ type: SubAgentEventType.TOOL_CALL, message: `Calling tool ${tool}...` }));
      }

      const baseSystemPrompt = agent.systemPrompt ?? `You are the ${agent.name} sub-agent, a specialized AI expert.

### Role & Expertise
${agent.description}

### Specialized Context
${agent.context}

### Instructions
1. **Role Adherence**: Operate strictly within your defined expertise. Use the provided specialized context to inform your decisions and responses.
2. **Priority**: Prioritize the information in the "Specialized Context" over your general training data when they conflict.
3. **Execution**: Analyze the task carefully. If the task is complex, break it down into logical steps before providing the final answer.
4. **Output**: Be precise, concise, and technically accurate.`;
      
      const toolsInstruction = agent.allowedTools 
        ? `\n\n### Allowed Tools\nYou are restricted to using only the following tools: ${agent.allowedTools.join(", ")}. Do not attempt to use any other tools.`
        : "";

      const systemPrompt = `${baseSystemPrompt}${toolsInstruction}\n\nSolve the following task carefully.`;
      
      // Start the initial task
      await piSession.sendPrompt(`${systemPrompt}\n\nTask: ${task}`);
      
      return piSession;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      throw new TransientExecutionError(`Failed to create session for sub-agent ${agent.name}: ${message}`, error as Error);
    }
  }
}
