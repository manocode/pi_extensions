import { SubAgentSession, SubAgentEventType, type AgentCallContext, type SubAgentExecutionMetrics } from "../domain/sub-agent-session.js";
import type { AgentSession } from "@earendil-works/pi-coding-agent";
import { TransientExecutionError } from "../domain/errors.js";
import { randomUUID } from "node:crypto";

// Implementation of a sub-agent session using the Pi coding agent SDK.
export class PiSubAgentSession extends SubAgentSession {
  public readonly id = randomUUID();
  public context?: AgentCallContext;
  public metrics?: SubAgentExecutionMetrics;

  constructor(
    private readonly session: AgentSession,
    private readonly agentName: string,
    context?: AgentCallContext
  ) {
    super();
    this.context = context;
  }

  // Sends a prompt to the Pi agent session and returns the response.
  async sendPrompt(prompt: string): Promise<string> {
    try {
      this.emit(SubAgentEventType.UPDATE, `Sending prompt to ${this.agentName}...`);
      
      const unsubscribe = this.session.subscribe((event) => {
        if (event.type === "message_update") {
          const msg = event.assistantMessageEvent;
          if (msg.type === "text_delta") {
            this.emit(SubAgentEventType.TEXT_DELTA, msg.delta);
          } else if (msg.type === "toolcall_start") {
            const toolCall = (msg.partial as any)?.content?.[(msg as any).contentIndex];
            const toolName = (msg as any).toolName || toolCall?.name;
            const args = (msg as any).args || toolCall?.arguments;
            this.emit(SubAgentEventType.TOOL_CALL, toolName, args);
          } else if (msg.type === "thinking_delta") {
            this.emit(SubAgentEventType.REASONING, msg.delta);
          }
        }
      });

      await this.session.prompt(prompt);
      unsubscribe();
      
      const result = this.session.getLastAssistantText();
      this.emit(SubAgentEventType.COMPLETE, result || "No response from sub-agent.");
      return result || "No response from sub-agent.";
    } catch (error: unknown) {
      this.emit(SubAgentEventType.ERROR, error instanceof Error ? error : new Error(String(error)));
      const message = error instanceof Error ? error.message : String(error);
      throw new TransientExecutionError(`Sub-agent ${this.agentName} failed to respond: ${message}`, error as Error);
    }
  }

  // Signals the session to stop.
  async stop(): Promise<void> {
    // Pi AgentSession may not have a direct 'stop' without disposing, 
    // but we can mark it as stopped in our wrapper if needed.
    this.emit(SubAgentEventType.UPDATE, `Stopping session for ${this.agentName}...`);
  }

  // Disposes of the underlying Pi agent session.
  async dispose(): Promise<void> {
    await this.session.dispose();
    this.emit(SubAgentEventType.UPDATE, `Session for ${this.agentName} disposed.`);
  }

  // Retrieves the last response from the Pi agent session.
  getLastResponse(): string | undefined {
    return this.session.getLastAssistantText();
  }
}
