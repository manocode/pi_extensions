import { createAgentSession } from "@earendil-works/pi-coding-agent";
import type { ISubAgentExecutor } from "../domain/sub-agent-executor.js";
import type { SubAgent } from "../domain/sub-agent.js";
import { PiSubAgentSession } from "./pi-sub-agent-session.js";

// Creates sub-agent sessions by spawning dedicated Pi agent sessions with specialized context.
export class PiSubAgentExecutor implements ISubAgentExecutor {
  constructor(
    private readonly cwd: string,
    private readonly model?: string,
    private readonly provider?: string
  ) {}

  async createSession(agent: SubAgent, task: string) {
    const { session } = await createAgentSession({ 
      cwd: this.cwd,
      model: this.model as any,
    });
    
    const piSession = new PiSubAgentSession(session, agent.name);
    
    const systemPrompt = `You are the ${agent.name} sub-agent.
Description: ${agent.description}
Context: ${agent.context}

Solve the following task carefully.`;
    
    // Start the initial task
    await piSession.sendPrompt(`${systemPrompt}\n\nTask: ${task}`);
    
    return piSession;
  }
}
