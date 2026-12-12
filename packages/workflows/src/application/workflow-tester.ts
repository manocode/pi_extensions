import { WorkflowEngine } from "./workflow-engine.js";
import { Evaluator, LLMEvaluator } from "@pi-extensions/evaluation";

/**
 * Provides a utility to test workflows by comparing their output against expected results.
 */
export class WorkflowTester {
  constructor(
    private readonly engine: WorkflowEngine,
    private readonly evaluator: Evaluator = new LLMEvaluator()
  ) {}

  async testWorkflow(workflowName: string, input: string, expected: any): Promise<{ passed: boolean, result: string, evaluation: any }> {
    const result = await this.engine.execute(workflowName, input);
    const evaluation = await this.evaluator.evaluate(result, expected);
    
    return {
      passed: evaluation.passed,
      result,
      evaluation,
    };
  }
}
