import { EventEmitter } from "node:events";
import { SubAgentSession, SubAgentEventType } from "../domain/sub-agent-session.js";
import type { AgentSession } from "@earendil-works/pi-coding-agent";

// Implementation of a sub-agent session using the Pi coding agent SDK.
export class PiSubAgentSession extends SubAgentSession {
  constructor(
    private readonly session: AgentSession,
    private readonly agentName: string
  ) {
    super();
  }

  async sendPrompt(prompt: string): Promise<string> {
    try {
      this.emit(SubAgentEventType.UPDATE, `Sending prompt to ${this.agentName}...`);
      await this.session.prompt(prompt);
      const result = this.session.getLastAssistantText();
      this.emit(SubAgentEventType.COMPLETE, result);
      return result || "No response from sub-agent.";
    } catch (error: any) {
      this.emit(SubAgentEventType.ERROR, error);
      throw error;
    }
  }

  async stop(): Promise<void> {
    // Pi AgentSession may not have a direct 'stop' without disposing, 
    // but we can mark it as stopped in our wrapper if needed.
    this.emit(SubAgentEventType.UPDATE, `Stopping session for ${this.agentName}...`);
  }

  async dispose(): Promise<void> {
    await this.session.dispose();
    this.emit(SubAgentEventType.UPDATE, `Session for ${this.agentName} disposed.`);
  }

  getLastResponse(): string | undefined {
    return this.session.getLastAssistantText();
  }
}
