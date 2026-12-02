import { SubAgentService } from "./sub-agent-service.js";
import type { ValidationResult } from "../domain/discovery-report.js";

export class DiscoveryValidationService {
  constructor(private readonly subAgentService: SubAgentService) {}

  async validate(reportText: string, originalRequest: string): Promise<ValidationResult> {
    const validationPrompt = `
      Original Request: ${originalRequest}
      Discovery Report: ${reportText}
      
      Validate the Discovery Report against the Output Contract. 
      Check for:
      - Clarity and specificity of the Goal.
      - Rigor of the Duplicate Check (must contain actual evidence from audits).
      - Completeness of Scope (explicit Inputs, Outputs, and Boundaries).
      
      Respond strictly in JSON format: { "isValid": boolean, "feedback": string, "errors": string[] }
    `;
    
    const resultText = await this.subAgentService.callSubAgent('discovery-validator', validationPrompt);
    try {
      return JSON.parse(resultText) as ValidationResult;
    } catch (e) {
      return { 
        isValid: false, 
        feedback: "Validator returned an invalid JSON format. Please ensure the output is strictly valid JSON.",
        errors: [e instanceof Error ? e.message : String(e)]
      };
    }
  }
}
