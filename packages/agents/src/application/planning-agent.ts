import { type Plan, type Planner, TemplatePlanner } from '@pi-extensions/planning';
import type { AgentService } from './agent-service.js';

/**
 * A specialized agent that uses a planner to decompose goals before execution.
 */
export class PlanningAgent {
    constructor(
        private readonly agentService: AgentService,
        private readonly planner: Planner = new TemplatePlanner(),
    ) {}

    /**
     * Executes a complex goal by first planning the steps and then executing them sequentially.
     */
    async executeGoal(
        agentType: string,
        goal: string,
        onUpdate?: (event: { type: string; message: string }) => void,
    ): Promise<string> {
        if (onUpdate) onUpdate({ type: 'PLANNING', message: `Planning for goal: ${goal}...` });

        const plan: Plan = await this.planner.createPlan(goal);
        let finalResult = '';

        for (const step of plan.steps) {
            if (onUpdate) onUpdate({ type: 'STEP_START', message: `Executing step: ${step.description}` });

            // Use the agent service to execute the step as a task
            const stepResult = await this.agentService.callAgent(agentType, step.description, (event) => {
                if (onUpdate) onUpdate(event);
            });

            finalResult += `\\nStep: ${step.description}\\nResult: ${stepResult}\\n`;
        }

        return finalResult;
    }
}
