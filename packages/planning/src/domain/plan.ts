/**
 * Represents a single step in an execution plan.
 */
export interface PlanStep {
  readonly id: string;
  readonly description: string;
  readonly status: 'pending' | 'in-progress' | 'completed' | 'failed';
  readonly result?: any;
  readonly error?: string;
}

/**
 * Represents a sequence of steps to achieve a goal.
 */
export interface Plan {
  readonly id: string;
  readonly goal: string;
  readonly steps: PlanStep[];
}

/**
 * Defines the interface for creating execution plans from goals.
 */
export interface Planner {
  createPlan(goal: string): Promise<Plan>;
}
