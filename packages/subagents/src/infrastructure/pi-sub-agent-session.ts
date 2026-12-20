import { randomUUID } from 'node:crypto';
import type { AgentSession } from '@earendil-works/pi-coding-agent';
import { SubAgentTimeoutError, TransientExecutionError } from '../domain/errors.js';
import {
    type AgentCallContext,
    SubAgentEventType,
    type SubAgentExecutionMetrics,
    SubAgentSession,
} from '../domain/sub-agent-session.js';

// Implementation of a sub-agent session using the Pi coding agent SDK.
export class PiSubAgentSession extends SubAgentSession {
    public readonly id = randomUUID();
    public context?: AgentCallContext;
    public metrics?: SubAgentExecutionMetrics;

    constructor(
        private readonly session: AgentSession,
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
            this.emit(SubAgentEventType.UPDATE, `Sending prompt to ${this.agentName}...`);

            unsubscribe = this.session.subscribe((event) => {
                if (event.type === 'message_update') {
                    const msg = event.assistantMessageEvent;
                    if (msg.type === 'text_delta') {
                        this.emit(SubAgentEventType.TEXT_DELTA, msg.delta);
                    } else if (msg.type === 'toolcall_start') {
                        const content = msg.partial.content[msg.contentIndex];
                        const toolCall = content?.type === 'toolCall' ? content : undefined;
                        this.emit(SubAgentEventType.TOOL_CALL, toolCall?.name ?? 'unknown', toolCall?.arguments ?? {});
                    } else if (msg.type === 'thinking_delta') {
                        this.emit(SubAgentEventType.REASONING, msg.delta);
                    }
                }
            });

            await this.withExecutionTimeout(this.session.prompt(prompt));

            const result = this.session.getLastAssistantText();
            this.emit(SubAgentEventType.COMPLETE, result || 'No response from sub-agent.');
            return result || 'No response from sub-agent.';
        } catch (error: unknown) {
            if (error instanceof SubAgentTimeoutError) {
                await this.session.abort().catch(() => undefined);
            }
            this.emit(SubAgentEventType.ERROR, error instanceof Error ? error : new Error(String(error)));
            if (error instanceof SubAgentTimeoutError) {
                throw error;
            }
            const message = error instanceof Error ? error.message : String(error);
            throw new TransientExecutionError(
                `Sub-agent ${this.agentName} failed to respond: ${message}`,
                error as Error,
            );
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
            timer = setTimeout(() => reject(new SubAgentTimeoutError(timeoutMs)), timeoutMs);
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
        this.emit(SubAgentEventType.UPDATE, `Stopping session for ${this.agentName}...`);
        await this.session.abort();
    }

    // Disposes of the underlying Pi agent session.
    async dispose(): Promise<void> {
        await this.session.dispose();
        this.emit(SubAgentEventType.UPDATE, `Session for ${this.agentName} disposed.`);
    }

    // Retrieves the last response from the Pi agent session.
    getLastResponse(): string | undefined {
        return this.session.getLastAssistantText();
    }
}
