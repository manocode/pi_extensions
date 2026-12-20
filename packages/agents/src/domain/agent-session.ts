import { EventStream } from './event-stream.js';

export type AgentMessageContent = string | readonly unknown[];

export enum AgentEventType {
    UPDATE = 'update',
    TEXT_DELTA = 'textDelta',
    TOOL_CALL = 'toolCall',
    REASONING = 'reasoning',
    COMPLETE = 'complete',
    ERROR = 'error',
}

export interface AgentSessionEvents {
    [AgentEventType.UPDATE]: (message: string) => void;
    [AgentEventType.TEXT_DELTA]: (delta: string) => void;
    [AgentEventType.TOOL_CALL]: (tool: string, args: Record<string, unknown>) => void;
    [AgentEventType.REASONING]: (thought: string) => void;
    [AgentEventType.COMPLETE]: (result: string) => void;
    [AgentEventType.ERROR]: (error: Error) => void;
}

export interface AgentCallContext {
    agentId: string;
    depth: number;
    parentAgentId?: string;
    breadcrumbs: string[];
}

export interface AgentExecutionMetrics {
    durationMs: number;
    tokensUsed?: number;
    startTime: Date;
    endTime: Date;
}

export interface EnhancedAgentMessage {
    sessionId: string;
    content: AgentMessageContent;
    context: AgentCallContext;
    metrics?: AgentExecutionMetrics;
    isPinned?: boolean;
    status: 'Running' | 'Completed' | 'Error';
}

/**
 * Manages the lifecycle and interaction with a running agent session.
 */
export abstract class AgentSession {
    protected readonly eventStream = new EventStream<AgentSessionEvents>();

    // Registers an event listener.
    on<K extends keyof AgentSessionEvents>(event: K, callback: AgentSessionEvents[K]): void {
        this.eventStream.on(event, callback);
    }

    // Removes an event listener.
    off<K extends keyof AgentSessionEvents>(event: K, callback: AgentSessionEvents[K]): void {
        this.eventStream.off(event, callback);
    }

    // Triggers an event.
    emit<K extends keyof AgentSessionEvents>(event: K, ...args: Parameters<AgentSessionEvents[K]>): void {
        this.eventStream.emit(event, ...args);
    }

    // Sends a prompt to the agent session.
    abstract sendPrompt(prompt: string): Promise<string>;
    // Signals the agent to stop processing.
    abstract stop(): Promise<void>;
    // Releases session resources.
    abstract dispose(): Promise<void>;
    // Retrieves the last result produced by the agent.
    abstract getLastResponse(): string | undefined;
}
