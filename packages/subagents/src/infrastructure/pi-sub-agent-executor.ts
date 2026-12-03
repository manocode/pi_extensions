import { createAgentSession } from "@earendil-works/pi-coding-agent";
import type { ISubAgentExecutor } from "../domain/sub-agent-executor.js";

// Executes sub-agent tasks by spawning a dedicated Pi agent session with specialized context.
export class PiSubAgentExecutor implements ISubAgentExecutor {
  constructor(
    private readonly cwd: string,
    private readonly model?: string,
    private readonly provider?: string
  ) {}

  async execute(agent: { name: string, description: string, context: string }, task: string, onUpdate?: (message: string) => void): Promise<string> {
    onUpdate?.(`Initializing ${agent.name}...`);
    const { session } = await createAgentSession({ 
      cwd: this.cwd,
      model: this.model as any,
    });
    
    try {
      const systemPrompt = `You are the ${agent.name} sub-agent.
Description: ${agent.description}
Context: ${agent.context}

Solve the following task carefully.`;
      
      onUpdate?.(`Sub-agent ${agent.name} is thinking...`);
      await session.prompt(`${systemPrompt}\n\nTask: ${task}`);
      
      const text = session.getLastAssistantText();
      
      return text || "No response from sub-agent.";
    } finally {
      await session.dispose();
    }
  }
}
