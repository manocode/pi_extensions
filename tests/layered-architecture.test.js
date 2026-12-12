"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const tools_1 = require("@pi-extensions/tools");
const planning_1 = require("@pi-extensions/planning");
const identity_1 = require("@pi-extensions/identity");
const observability_1 = require("@pi-extensions/observability");
const evaluation_1 = require("@pi-extensions/evaluation");
const core_1 = require("@pi-extensions/core");
(0, vitest_1.describe)('Layered Architecture Integration', () => {
    (0, vitest_1.it)('should integrate all layers for a simple task', async () => {
        // 1. Setup Identity
        const identityManager = new identity_1.SimpleIdentityManager();
        const agentId = 'test-agent';
        identityManager.assignRole(agentId, 'admin');
        (0, vitest_1.expect)(identityManager.hasPermission(agentId, 'tool:execute')).toBe(true);
        // 2. Setup Tool
        const mockTool = {
            id: 'weather-tool',
            name: 'weather-tool',
            description: 'Gets weather',
            schema: {},
            execute: async (args) => ({ success: true, data: 'Sunny' }),
        };
        tools_1.toolRegistry.register(mockTool);
        const tool = tools_1.toolRegistry.getTool('weather-tool');
        (0, vitest_1.expect)(tool).toBe(mockTool);
        // 3. Setup Planning
        const planner = new planning_1.DefaultPlanner();
        const plan = await planner.plan('Check weather');
        (0, vitest_1.expect)(plan.goal).toBe('Check weather');
        (0, vitest_1.expect)(plan.steps.length).toBeGreaterThan(0);
        // 4. Setup Observability
        const span = observability_1.telemetryClient.startSpan('integration-test', 'trace-123');
        span.setAttribute('test', 'true');
        let eventReceived = false;
        core_1.globalEventBus.subscribe('telemetry:span_completed', () => {
            eventReceived = true;
        });
        observability_1.telemetryClient.endSpan(span);
        // Note: telemetryClient.endSpan calls recordSpan which emits to globalEventBus
        (0, vitest_1.expect)(eventReceived).toBe(true);
        // 5. Setup Evaluation
        const evaluator = new evaluation_1.DefaultEvaluator();
        const evalResult = await evaluator.evaluate('Check weather', 'Sunny', 'Sunny');
        (0, vitest_1.expect)(evalResult.score).toBe(1.0);
    });
});
//# sourceMappingURL=layered-architecture.test.js.map