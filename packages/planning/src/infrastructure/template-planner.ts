import { randomUUID } from 'node:crypto';
import type { Plan, Planner } from '../domain/types.js';

/**
 * Produces a fixed three-step template plan; it does not perform model-driven planning.
 */
export class TemplatePlanner implements Planner {
    private plans = new Map<string, Plan>();

    async createPlan(goal: string): Promise<Plan> {
        const planId = randomUUID();
        const plan: Plan = {
            id: planId,
            goal,
            steps: [
                {
                    id: randomUUID(),
                    description: `Analyze goal: ${goal}`,
                    status: 'pending',
                },
                {
                    id: randomUUID(),
                    description: `Execute primary action for ${goal}`,
                    status: 'pending',
                },
                {
                    id: randomUUID(),
                    description: `Verify result for ${goal}`,
                    status: 'pending',
                },
            ],
        };

        this.plans.set(planId, plan);
        return plan;
    }

    async updatePlan(planId: string, updates: Partial<Plan>): Promise<Plan> {
        const plan = this.plans.get(planId);
        if (!plan) {
            throw new Error(`Plan with id ${planId} not found.`);
        }

        const updatedPlan = { ...plan, ...updates };
        this.plans.set(planId, updatedPlan);
        return updatedPlan;
    }
}
