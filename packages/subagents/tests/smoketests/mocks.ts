import type { Span, TelemetryClient } from '@pi-extensions/observability';
import { EventStream } from '../../src/domain/event-stream';
import type { SubAgentExecutor } from '../../src/domain/sub-agent-executor';
import type { SubAgent, SubAgentRepository } from '../../src/domain/sub-agent-repo';
import { type SubAgentEventType, SubAgentSession } from '../../src/domain/sub-agent-session';

export class MockTelemetryClient implements TelemetryClient {
    startSpan(name: string, _options?: any): Span {
        return {
            spanId: 'mock-id',
            traceId: 'mock-trace',
            name,
            startTime: new Date(),
            attributes: {},
            parentSpanId: undefined,
        };
    }
    endSpan(_span: Span): void {}
    recordEvent(_span: Span, _eventName: string, _attributes?: any): void {}
}

export class MockSubAgentRepo implements SubAgentRepository {
    private agents = new Map<string, SubAgent>();

    addAgent(agent: SubAgent) {
        this.agents.set(agent.id, agent);
    }

    async findById(id: string): Promise<SubAgent | undefined> {
        return this.agents.get(id);
    }

    async findAll(): Promise<SubAgent[]> {
        return Array.from(this.agents.values());
    }
}

export class MockSubAgentSession extends SubAgentSession {
    private events = new EventStream<{ UPDATE: (msg: string) => void }>();
    private lastResponse = '';
    public disposed = false;

    constructor(task: string) {
        super(task);
    }

    on(event: SubAgentEventType.UPDATE, callback: (msg: string) => void) {
        this.events.on(event, callback);
    }

    async sendPrompt(prompt: string): Promise<string> {
        this.lastResponse = `Response to ${prompt}`;
        return this.lastResponse;
    }

    getLastResponse(): string {
        return this.lastResponse;
    }

    async dispose(): Promise<void> {
        this.disposed = true;
    }

    emitUpdate(msg: string) {
        this.events.emit('UPDATE', msg);
    }
}

export class MockSubAgentExecutor implements SubAgentExecutor {
    async createSession(_agent: SubAgent, task: string, _options?: any): Promise<SubAgentSession> {
        const session = new MockSubAgentSession(task);
        await session.sendPrompt(task);
        return session;
    }
}
