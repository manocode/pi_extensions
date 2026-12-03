import { EventEmitter } from "node:events";

export enum SubAgentEventType {
  UPDATE = "update",
  TOOL_CALL = "toolCall",
  REASONING = "reasoning",
  COMPLETE = "complete",
  ERROR = "error",
}

export interface SubAgentSessionEvents {
  [SubAgentEventType.UPDATE]: (message: string) => void;
  [SubAgentEventType.TOOL_CALL]: (tool: string, args: any) => void;
  [SubAgentEventType.REASONING]: (thought: string) => void;
  [SubAgentEventType.COMPLETE]: (result: string) => void;
  [SubAgentEventType.ERROR]: (error: Error) => void;
}

// Manages the lifecycle and interaction with a running sub-agent session.
export abstract class SubAgentSession extends EventEmitter {
  abstract sendPrompt(prompt: string): Promise<string>;
  abstract stop(): Promise<void>;
  abstract dispose(): Promise<void>;
  abstract getLastResponse(): string | undefined;
}
