import fs from 'node:fs/promises';
import { type EvaluationResult, type Evaluator, ExactMatchEvaluator } from '@pi-extensions/evaluation';
import type { WorkflowEngine } from './workflow-engine.js';

export interface WorkflowTestCase {
    input: string;
    expected: unknown;
}

export interface WorkflowTestResult {
    input: string;
    result: string;
    evaluation: EvaluationResult;
    passed: boolean;
}

/**
 * Provides a utility to test workflows by comparing their output against expected results.
 */
export class WorkflowTester {
    constructor(
        private readonly engine: WorkflowEngine,
        private readonly evaluator: Evaluator = new ExactMatchEvaluator(),
    ) {}

    async testWorkflow(workflowName: string, input: string, expected: unknown): Promise<WorkflowTestResult> {
        const result = await this.engine.execute(workflowName, input);
        const evaluation = await this.evaluator.evaluate(result, expected, input);

        return {
            input,
            passed: evaluation.passed,
            result,
            evaluation,
        };
    }

    async runDataset(
        datasetPath: string,
        workflowName: string,
    ): Promise<{ total: number; passed: number; results: WorkflowTestResult[] }> {
        const content = await fs.readFile(datasetPath, 'utf8');
        const dataset: unknown = JSON.parse(content);
        if (!dataset || typeof dataset !== 'object' || !Array.isArray((dataset as { testCases?: unknown }).testCases)) {
            throw new Error(`Dataset '${datasetPath}' must contain a testCases array.`);
        }

        const testCases = (dataset as { testCases: unknown[] }).testCases;
        const results: WorkflowTestResult[] = [];
        let passed = 0;

        for (const [index, testCase] of testCases.entries()) {
            if (
                !testCase ||
                typeof testCase !== 'object' ||
                typeof (testCase as { input?: unknown }).input !== 'string'
            ) {
                throw new Error(`Dataset '${datasetPath}' test case ${index} must have a string input.`);
            }

            const input = (testCase as { input: string }).input;
            const expected = (testCase as { expected?: unknown }).expected;
            const testResult = await this.testWorkflow(workflowName, input, expected);
            if (testResult.passed) passed++;
            results.push(testResult);
        }

        return {
            total: testCases.length,
            passed,
            results,
        };
    }
}
