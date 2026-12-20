import { ExactMatchEvaluator } from '@pi-extensions/evaluation';
import { DefaultIdentityManager } from '@pi-extensions/identity';
import { DefaultTelemetryClient } from '@pi-extensions/observability';
import { TemplatePlanner } from '@pi-extensions/planning';
import { DefaultToolRegistry, type Tool } from '@pi-extensions/tools';
import { Type } from 'typebox';
import { describe, expect, it } from 'vitest';

describe('Layered architecture integration', () => {
    it('integrates tools, identity, planning, telemetry, and evaluation', async () => {
        const identityManager = new DefaultIdentityManager();
        identityManager.registerIdentity({
            id: 'test-agent',
            name: 'Test Agent',
            roles: [],
            attributes: {},
        });
        identityManager.assignRole('test-agent', 'admin');
        expect(identityManager.hasPermission('test-agent', 'tool:execute')).toBe(true);

        const toolRegistry = new DefaultToolRegistry();
        const sumTool: Tool<{ a: number; b: number }, number> = {
            name: 'sum',
            description: 'Sums two numbers',
            inputSchema: Type.Object({ a: Type.Number(), b: Type.Number() }),
            execute: async ({ a, b }) => a + b,
        };
        toolRegistry.register(sumTool);

        expect(toolRegistry.getTool('sum')).toBe(sumTool);
        await expect(toolRegistry.executeTool('sum', { a: 1, b: 2 })).resolves.toBe(3);
        await expect(toolRegistry.executeTool('sum', { a: '1', b: 2 })).rejects.toThrow(
            "Invalid arguments for tool 'sum'",
        );

        const planner = new TemplatePlanner();
        const plan = await planner.createPlan('Check weather');
        expect(plan.goal).toBe('Check weather');
        expect(plan.steps.length).toBeGreaterThan(0);

        const telemetry = new DefaultTelemetryClient();
        const span = telemetry.startSpan('integration-test', { attributes: { test: 'true' } });
        expect(span.id).toBeTruthy();
        telemetry.endSpan(span);

        const evaluator = new ExactMatchEvaluator();
        const evaluation = await evaluator.evaluate('Sunny', 'Sunny');
        expect(evaluation.passed).toBe(true);
        expect(evaluation.score).toBe(1.0);
    });
});
