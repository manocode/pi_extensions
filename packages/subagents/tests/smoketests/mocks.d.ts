import { ISubAgentRepository, SubAgent } from "../../src/domain/sub-agent-repo";
import { ISubAgentExecutor } from "../../src/domain/sub-agent-executor";
import { SubAgentSession, SubAgentEventType } from "../../src/domain/sub-agent-session";
import { TelemetryClient, Span } from "@pi-extensions/observability";
export declare class MockTelemetryClient implements TelemetryClient {
    startSpan(name: string, options?: any): Span;
    endSpan(span: Span): void;
    recordEvent(span: Span, eventName: string, attributes?: any): void;
}
export declare class MockSubAgentRepo implements ISubAgentRepository {
    private agents;
    addAgent(agent: SubAgent): void;
    findById(id: string): Promise<SubAgent | undefined>;
    findAll(): Promise<SubAgent[]>;
}
export declare class MockSubAgentSession extends SubAgentSession {
    private events;
    private lastResponse;
    disposed: boolean;
    constructor(task: string);
    on(event: SubAgentEventType.UPDATE, callback: (msg: string) => void): void;
    sendPrompt(prompt: string): Promise<string>;
    getLastResponse(): string;
    dispose(): Promise<void>;
    emitUpdate(msg: string): void;
}
export declare class MockSubAgentExecutor implements ISubAgentExecutor {
    createSession(agent: SubAgent, task: string, options?: any): Promise<SubAgentSession>;
}
//# sourceMappingURL=mocks.d.ts.map