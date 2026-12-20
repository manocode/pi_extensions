import { EventStream } from './event-stream.js';

export type SubAgentMessageContent = string | readonly unknown[];

export enum SubAgentEventType {
    UPDATE = 'update',
    TEXT_DELTA = 'textDelta',
    TOOL_CALL = 'toolCall',
    REASONING = 'reasoning',
    COMPLETE = 'complete',
    ERROR = 'error',
}

export interface SubAgentSessionEvents {
    [SubAgentEventType.UPDATE]: (message: string) => void;
    [SubAgentEventType.TEXT_DELTA]: (delta: string) => void;
    [SubAgentEventType.TOOL_CALL]: (tool: string, args: Record<string, unknown>) => void;
    [SubAgentEventType.REASONING]: (thought: string) => void;
    [SubAgentEventType.COMPLETE]: (result: string) => void;
    [SubAgentEventType.ERROR]: (error: Error) => void;
}

export interface AgentCallContext {
    agentId: string;
    depth: number;
    parentAgentId?: string;
    breadcrumbs: string[];
}

export interface SubAgentExecutionMetrics {
    durationMs: number;
    tokensUsed?: number;
    startTime: Date;
    endTime: Date;
}

export interface EnhancedSubAgentMessage {
    sessionId: string;
    content: SubAgentMessageContent;
    context: AgentCallContext;
    metrics?: SubAgentExecutionMetrics;
    isPinned?: boolean;
    status: 'Running' | 'Completed' | 'Error';
}

/**
 * Manages the lifecycle and interaction with a running sub-agent session.
 */
export abstract class SubAgentSession {
    protected readonly eventStream = new EventStream<SubAgentSessionEvents>();

    // Registers an event listener.
    on<K extends keyof SubAgentSessionEvents>(event: K, callback: SubAgentSessionEvents[K]): void {
        this.eventStream.on(event, callback);
    }

    // Removes an event listener.
    off<K extends keyof SubAgentSessionEvents>(event: K, callback: SubAgentSessionEvents[K]): void {
        this.eventStream.off(event, callback);
    }

    // Triggers an event.
    emit<K extends keyof SubAgentSessionEvents>(event: K, ...args: Parameters<SubAgentSessionEvents[K]>): void {
        this.eventStream.emit(event, ...args);
    }

    // Sends a prompt to the sub-agent session.
    abstract sendPrompt(prompt: string): Promise<string>;
    // Signals the sub-agent to stop processing.
    abstract stop(): Promise<void>;
    // Releases session resources.
    abstract dispose(): Promise<void>;
    // Retrieves the last result produced by the sub-agent.
    abstract getLastResponse(): string | undefined;
}
