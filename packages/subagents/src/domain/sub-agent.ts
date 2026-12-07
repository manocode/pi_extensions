// Represents the metadata and instructional context of a specialized sub-agent.
export interface SubAgent {
  id: string;
  name: string;
  description: string;
  context: string;
  model?: string;
  systemPrompt?: string;
  allowedTools?: string[];
}
