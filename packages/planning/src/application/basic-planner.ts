import { Plan, PlanStep, Planner } from '../domain/plan.js';
import { randomUUID } from 'node:crypto';

/**
 * Provides a basic planning implementation that decomposes goals into generic steps.
 */
export class BasicPlanner implements Planner {
  async createPlan(goal: string): Promise<Plan> {
    // In a real implementation, this would use an LLM to decompose the goal.
    const steps: PlanStep[] = [
      { id: randomUUID(), description: `Analyze goal: ${goal}`, status: 'pending' },
      { id: randomUUID(), description: `Execute primary task for: ${goal}`, status: 'pending' },
      { id: randomUUID(), description: `Verify results for: ${goal}`, status: 'pending' },
    ];

    return {
      id: randomUUID(),
      goal,
      steps,
    };
  }
}
