// Represents the metadata and instructional context of a specialized sub-agent.
export interface SubAgent {
    name: string;
    description: string;
    context: string;
    model?: string;
    systemPrompt?: string;
    allowedTools?: string[];
}
