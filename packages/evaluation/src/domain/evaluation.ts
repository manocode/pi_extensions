/**
 * Represents the result of an evaluation against a criterion.
 */
export interface EvaluationResult {
  readonly score: number; // 0 to 1
  readonly feedback: string;
  readonly passed: boolean;
}

/**
 * Defines the interface for evaluating agent outputs.
 */
export interface Evaluator {
  evaluate(output: any, expected: any): Promise<EvaluationResult>;
}
