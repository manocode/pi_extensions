import fs from "node:fs/promises";
import path from "node:path";
import yaml from "js-yaml";
import { 
  WorkflowDefinition, 
  WorkflowStep, 
  WorkflowContext, 
  WorkflowResult,
  type WorkflowProgress
} from "../domain/types.js";
import * as subagents from "@pi-extensions/subagents";

export { type WorkflowProgress };

// Orchestrates the execution of multi-step workflows defined in YAML, managing state and sub-agent delegation.
export class WorkflowEngine {
  constructor(private ctx: any) {}

  async loadWorkflow(workflowName: string): Promise<WorkflowDefinition> {
    const cwd = this.ctx.cwd || process.cwd();
    const filePath = path.join(cwd, ".pi", "workflows", workflowName, "WORKFLOW.yaml");
    const content = await fs.readFile(filePath, "utf8");
    return yaml.load(content) as WorkflowDefinition;
  }

  async execute(
    workflowName: string, 
    input: string, 
    onUpdate?: (message: string) => void,
    onProgress?: (progress: WorkflowProgress) => void
  ): Promise<string> {
    onUpdate?.(`Loading workflow ${workflowName}...`);
    const definition = await this.loadWorkflow(workflowName);
    const context: WorkflowContext = {
      input,
      outputs: {},
    };

    const totalSteps = definition.steps.length;

    for (let i = 0; i < totalSteps; i++) {
      const step = definition.steps[i];
      
      onProgress?.({
        workflowName,
        currentStepName: step.id,
        currentStepIndex: i + 1,
        totalSteps,
      });

      if (step.parallel) {
        await this.executeParallel(step, context, onUpdate);
      } else {
        await this.executeStep(step, context, onUpdate);
      }
    }

    // The final result is usually the output of the last step
    const lastStepId = definition.steps[definition.steps.length - 1].id;
    return context.outputs[lastStepId] || "Workflow completed with no output.";
  }

  private async executeStep(step: WorkflowStep, context: WorkflowContext, onUpdate?: (message: string) => void): Promise<void> {
    if (!step.agent || !step.prompt) {
      throw new Error(`Step ${step.id} must have both agent and prompt.`);
    }

    onUpdate?.(`Executing step ${step.id}...`);
    const prompt = this.resolveTemplate(step.prompt, context);
    const service = subagents.createSubAgentService(this.ctx);
    
    const result = await service.callSubAgent(step.agent, prompt, (event) => onUpdate?.(event.message));
    context.outputs[step.id] = result;
  }

  private async executeParallel(step: WorkflowStep, context: WorkflowContext, onUpdate?: (message: string) => void): Promise<void> {
    if (!step.parallel) return;

    onUpdate?.(`Executing parallel step ${step.id}...`);
    const results = await Promise.all(
      step.parallel.map(async (subStep) => {
        if (!subStep.agent || !subStep.prompt) {
          throw new Error(`Parallel step ${subStep.id} must have both agent and prompt.`);
        }

        const prompt = this.resolveTemplate(subStep.prompt, context);
        const service = subagents.createSubAgentService(this.ctx);
        const result = await service.callSubAgent(subStep.agent, prompt, (event) => {
          onUpdate?.(`[${subStep.id}] ${event.message}`);
        });
        return { id: subStep.id, output: result };
      })
    );

    for (const res of results) {
      context.outputs[`${step.id}.${res.id}`] = res.output;
    }
  }

  private resolveTemplate(template: string, context: WorkflowContext): string {
    return template.replace(/\{\{(.+?)\}\}/g, (_, key) => {
      if (key === "input") return context.input;
      
      // Handle nested outputs like {{design-parallel.architect.output}}
      const cleanKey = key.endsWith(".output") ? key.slice(0, -7) : key;
      return context.outputs[cleanKey] || `[Missing: ${key}]`;
    });
  }
}
