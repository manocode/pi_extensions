import type { EvaluationResult, Evaluator } from '../domain/types.js';

/**
 * Compares serialized outputs for exact equality; this is not an LLM-based evaluator.
 */
export class ExactMatchEvaluator implements Evaluator {
    async evaluate(output: unknown, expected: unknown, _input?: unknown): Promise<EvaluationResult> {
        const isPass = JSON.stringify(output) === JSON.stringify(expected);

        return {
            score: isPass ? 1.0 : 0.0,
            feedback: isPass ? 'Output matches expected result.' : 'Output deviates from expected result.',
            passed: isPass,
            metrics: {
                similarity: isPass ? 1.0 : 0.0,
            },
        };
    }
}
