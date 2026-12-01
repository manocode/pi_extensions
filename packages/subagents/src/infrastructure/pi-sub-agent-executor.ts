import { createAgentSession } from "@earendil-works/pi-coding-agent";
import type { ISubAgentExecutor } from "../domain/sub-agent-executor.js";

export class PiSubAgentExecutor implements ISubAgentExecutor {
  async execute(agent: { name: string, description: string, context: string }, task: string): Promise<string> {
    const { session } = await createAgentSession();
    
    try {
      // Set the system prompt to define the sub-agent persona
      const systemPrompt = `You are the ${agent.name} sub-agent.
Description: ${agent.description}
Context: ${agent.context}

Solve the following task carefully.`;
      
      // We can't easily set systemPrompt on a session created via createAgentSession 
      // unless we pass it in options? 
      // According to SDK docs: "session.systemPrompt is read-only".
      // But maybe we can include it in the first prompt or use a different method.
      // Actually, if I want to change the system prompt, I might need to use 
      // a custom session setup or just prepending it to the prompt.
      
      await session.prompt(`${systemPrompt}\n\nTask: ${task}`);
      return session.getLastAssistantText() || "No response from sub-agent.";
    } finally {
      await session.dispose();
    }
  }
}
