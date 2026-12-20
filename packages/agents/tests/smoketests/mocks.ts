import type { Span, TelemetryClient } from '@pi-extensions/observability';
import type { AgentExecutor } from '../../src/domain/agent-executor';
import type { Agent, AgentRepository } from '../../src/domain/agent-repo';
import { type AgentEventType, AgentSession } from '../../src/domain/agent-session';
import { EventStream } from '../../src/domain/event-stream';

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

export class MockAgentRepo implements AgentRepository {
    private agents = new Map<string, Agent>();

    addAgent(agent: Agent) {
        this.agents.set(agent.id, agent);
    }

    async findById(id: string): Promise<Agent | undefined> {
        return this.agents.get(id);
    }

    async findAll(): Promise<Agent[]> {
        return Array.from(this.agents.values());
    }
}

export class MockAgentSession extends AgentSession {
    private events = new EventStream<{ UPDATE: (msg: string) => void }>();
    private lastResponse = '';
    public disposed = false;

    constructor(task: string) {
        super(task);
    }

    on(event: AgentEventType.UPDATE, callback: (msg: string) => void) {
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

export class MockAgentExecutor implements AgentExecutor {
    async createSession(_agent: Agent, task: string, _options?: any): Promise<AgentSession> {
        const session = new MockAgentSession(task);
        await session.sendPrompt(task);
        return session;
    }
}
