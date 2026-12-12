"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MockSubAgentExecutor = exports.MockSubAgentSession = exports.MockSubAgentRepo = exports.MockTelemetryClient = void 0;
const sub_agent_session_1 = require("../../src/domain/sub-agent-session");
const event_stream_1 = require("../../src/domain/event-stream");
class MockTelemetryClient {
    startSpan(name, options) {
        return { spanId: 'mock-id', traceId: 'mock-trace', name, startTime: new Date(), attributes: {}, parentSpanId: undefined };
    }
    endSpan(span) { }
    recordEvent(span, eventName, attributes) { }
}
exports.MockTelemetryClient = MockTelemetryClient;
class MockSubAgentRepo {
    agents = new Map();
    addAgent(agent) {
        this.agents.set(agent.id, agent);
    }
    async findById(id) {
        return this.agents.get(id);
    }
    async findAll() {
        return Array.from(this.agents.values());
    }
}
exports.MockSubAgentRepo = MockSubAgentRepo;
class MockSubAgentSession extends sub_agent_session_1.SubAgentSession {
    events = new event_stream_1.EventStream();
    lastResponse = "";
    disposed = false;
    constructor(task) {
        super(task);
    }
    on(event, callback) {
        this.events.on("UPDATE", callback);
    }
    async sendPrompt(prompt) {
        this.lastResponse = `Response to ${prompt}`;
        return this.lastResponse;
    }
    getLastResponse() {
        return this.lastResponse;
    }
    async dispose() {
        this.disposed = true;
    }
    emitUpdate(msg) {
        this.events.emit("UPDATE", msg);
    }
}
exports.MockSubAgentSession = MockSubAgentSession;
class MockSubAgentExecutor {
    async createSession(agent, task, options) {
        const session = new MockSubAgentSession(task);
        await session.sendPrompt(task);
        return session;
    }
}
exports.MockSubAgentExecutor = MockSubAgentExecutor;
//# sourceMappingURL=mocks.js.map