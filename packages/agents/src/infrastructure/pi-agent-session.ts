import { randomUUID } from 'node:crypto';
import type { AgentSession as PiSdkAgentSession } from '@earendil-works/pi-coding-agent';
import {
    type AgentCallContext,
    AgentEventType,
    type AgentExecutionMetrics,
    AgentSession,
} from '../domain/agent-session.js';
import { AgentTimeoutError, TransientExecutionError } from '../domain/errors.js';

// Implementation of an agent session using the Pi coding agent SDK.
export class PiAgentSession extends AgentSession {
    public readonly id = randomUUID();
    public context?: AgentCallContext;
    public metrics?: AgentExecutionMetrics;

    constructor(
        private readonly session: PiSdkAgentSession,
        private readonly agentName: string,
        context?: AgentCallContext,
        private readonly executionTimeoutMs?: number,
    ) {
        super();
        this.context = context;
    }

    // Sends a prompt to the Pi agent session and returns the response.
    async sendPrompt(prompt: string): Promise<string> {
        let unsubscribe: (() => void) | undefined;
        try {
            this.emit(AgentEventType.UPDATE, `Sending prompt to ${this.agentName}...`);

            unsubscribe = this.session.subscribe((event) => {
                if (event.type === 'message_update') {
                    const msg = event.assistantMessageEvent;
                    if (msg.type === 'text_delta') {
                        this.emit(AgentEventType.TEXT_DELTA, msg.delta);
                    } else if (msg.type === 'toolcall_start') {
                        const content = msg.partial.content[msg.contentIndex];
                        const toolCall = content?.type === 'toolCall' ? content : undefined;
                        this.emit(AgentEventType.TOOL_CALL, toolCall?.name ?? 'unknown', toolCall?.arguments ?? {});
                    } else if (msg.type === 'thinking_delta') {
                        this.emit(AgentEventType.REASONING, msg.delta);
                    }
                }
            });

            await this.withExecutionTimeout(this.session.prompt(prompt));

            const result = this.session.getLastAssistantText();
            this.emit(AgentEventType.COMPLETE, result || 'No response from agent.');
            return result || 'No response from agent.';
        } catch (error: unknown) {
            if (error instanceof AgentTimeoutError) {
                await this.session.abort().catch(() => undefined);
            }
            this.emit(AgentEventType.ERROR, error instanceof Error ? error : new Error(String(error)));
            if (error instanceof AgentTimeoutError) {
                throw error;
            }
            const message = error instanceof Error ? error.message : String(error);
            throw new TransientExecutionError(`Agent ${this.agentName} failed to respond: ${message}`, error as Error);
        } finally {
            unsubscribe?.();
        }
    }

    private async withExecutionTimeout<T>(operation: Promise<T>): Promise<T> {
        const timeoutMs = this.executionTimeoutMs;
        if (!timeoutMs || timeoutMs <= 0) {
            return operation;
        }

        let timer: ReturnType<typeof setTimeout> | undefined;
        const timeout = new Promise<never>((_resolve, reject) => {
            timer = setTimeout(() => reject(new AgentTimeoutError(timeoutMs)), timeoutMs);
            timer.unref?.();
        });

        try {
            return await Promise.race([operation, timeout]);
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    // Signals the session to stop.
    async stop(): Promise<void> {
        this.emit(AgentEventType.UPDATE, `Stopping session for ${this.agentName}...`);
        await this.session.abort();
    }

    // Disposes of the underlying Pi agent session.
    async dispose(): Promise<void> {
        await this.session.dispose();
        this.emit(AgentEventType.UPDATE, `Session for ${this.agentName} disposed.`);
    }

    // Retrieves the last response from the Pi agent session.
    getLastResponse(): string | undefined {
        return this.session.getLastAssistantText();
    }
}
