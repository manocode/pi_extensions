import { describe, expect, it } from 'vitest';
import { TemplatePlanner } from '../src/infrastructure/template-planner.js';

describe('TemplatePlanner', () => {
    it('should create a basic plan', async () => {
        const planner = new TemplatePlanner();
        const goal = 'Test goal';
        const plan = await planner.createPlan(goal);

        expect(plan.goal).toBe(goal);
        expect(plan.steps.length).toBeGreaterThan(0);
        expect(plan.steps[0].status).toBe('pending');
    });

    it('should update a plan', async () => {
        const planner = new TemplatePlanner();
        const plan = await planner.createPlan('Test goal');

        const updates = { goal: 'Updated goal' };
        const updatedPlan = await planner.updatePlan(plan.id, updates);

        expect(updatedPlan.goal).toBe('Updated goal');
    });

    it('should throw error when updating non-existent plan', async () => {
        const planner = new TemplatePlanner();
        await expect(planner.updatePlan('unknown', { goal: 'foo' })).rejects.toThrow('Plan with id unknown not found.');
    });
});
