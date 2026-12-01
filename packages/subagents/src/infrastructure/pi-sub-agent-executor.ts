import { createAgentSession } from "@earendil-works/pi-coding-agent";
import type { ISubAgentExecutor } from "../domain/sub-agent-executor.js";

export class PiSubAgentExecutor implements ISubAgentExecutor {
  constructor(
    private readonly cwd: string,
    private readonly model?: string,
    private readonly provider?: string
  ) {}

  async execute(agent: { name: string, description: string, context: string }, task: string): Promise<string> {
    console.log(`[subagent-executor] Creating session with cwd: ${this.cwd}`);
    const { session } = await createAgentSession({ 
      cwd: this.cwd,
      model: this.model as any,
    });
    
    try {
      const systemPrompt = `You are the ${agent.name} sub-agent.
Description: ${agent.description}
Context: ${agent.context}

Solve the following task carefully.`;
      
      console.log(`[subagent-executor] Using model: ${session.model?.id} from ${session.model?.provider}`);
      console.log(`[subagent-executor] Prompting sub-agent with task: ${task}`);
      
      await session.prompt(`${systemPrompt}\n\nTask: ${task}`);
      
      const text = session.getLastAssistantText();
      if (!text) {
        console.log(`[subagent-executor] No assistant text found. Messages count: ${session.messages.length}`);
        for (const msg of session.messages) {
          const content = (msg as any).content || (msg as any).text || "no content";
          console.log(`[subagent-executor] Message role: ${msg.role}, content: ${JSON.stringify(content).substring(0, 100)}...`);
        }
      }
      
      return text || "No response from sub-agent.";
    } finally {
      await session.dispose();
    }
  }
}
