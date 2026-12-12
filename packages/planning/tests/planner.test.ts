import { describe, it, expect } from 'vitest';
import { DefaultPlanner } from '../src/infrastructure/DefaultPlanner.js';

describe('DefaultPlanner', () => {
  it('should create a basic plan', async () => {
    const planner = new DefaultPlanner();
    const goal = 'Test goal';
    const plan = await planner.createPlan(goal);

    expect(plan.goal).toBe(goal);
    expect(plan.steps.length).toBeGreaterThan(0);
    expect(plan.steps[0].status).toBe('pending');
  });

  it('should update a plan', async () => {
    const planner = new DefaultPlanner();
    const plan = await planner.createPlan('Test goal');
    
    const updates = { goal: 'Updated goal' };
    const updatedPlan = await planner.updatePlan(plan.id, updates);
    
    expect(updatedPlan.goal).toBe('Updated goal');
  });

  it('should throw error when updating non-existent plan', async () => {
    const planner = new DefaultPlanner();
    await expect(planner.updatePlan('unknown', { goal: 'foo' })).rejects.toThrow('Plan with id unknown not found.');
  });
});
