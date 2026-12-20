// Represents the metadata and instructional context of a specialized agent.
export interface Agent {
    name: string;
    description: string;
    context: string;
    model?: string;
    systemPrompt?: string;
    allowedTools?: string[];
}
