import { WorkflowEngine } from "./workflow-engine.js";
import { Evaluator, LLMEvaluator } from "@pi-extensions/evaluation";
import fs from "node:fs/promises";
import path from "node:path";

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
    const evaluation = await this.evaluator.evaluate(result, expected, input);
    
    return {
      passed: evaluation.passed,
      result,
      evaluation,
    };
  }

  async runDataset(datasetPath: string, workflowName: string): Promise<{ total: number, passed: number, results: any[] }> {
    const content = await fs.readFile(datasetPath, "utf8");
    const dataset = JSON.parse(content);
    const results: any[] = [];
    let passed = 0;

    for (const testCase of dataset.testCases) {
      const { passed: isPassed, result, evaluation } = await this.testWorkflow(
        workflowName, 
        testCase.input, 
        testCase.expected
      );
      
      if (isPassed) passed++;
      results.push({
        input: testCase.input,
        result,
        evaluation,
        passed: isPassed
      });
    }

    return {
      total: dataset.testCases.length,
      passed,
      results,
    };
  }
}
