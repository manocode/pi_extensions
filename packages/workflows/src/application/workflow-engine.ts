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
import { TelemetryClient } from "@pi-extensions/observability";
import { Planner, DefaultPlanner } from "@pi-extensions/planning";

export { type WorkflowProgress };

// Orchestrates the execution of multi-step workflows defined in YAML, managing state and sub-agent delegation.
export class WorkflowEngine {
  constructor(
    private ctx: any, 
    private readonly telemetry: TelemetryClient,
    private readonly planner: Planner = new DefaultPlanner()
  ) {}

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
    const span = this.telemetry.startSpan(`workflow:execute:${workflowName}`, { attributes: { input } });
    try {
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
    } finally {
      this.telemetry.endSpan(span);
    }
  }

  async executeDynamic(
    goal: string,
    agentType: string,
    onUpdate?: (message: string) => void
  ): Promise<string> {
    const span = this.telemetry.startSpan(`workflow:executeDynamic`, { attributes: { goal } });
    try {
      onUpdate?.(`Generating dynamic plan for: ${goal}...`);
      const plan = await this.planner.createPlan(goal);
      const context: WorkflowContext = {
        input: goal,
        outputs: {},
      };

      for (const step of plan.steps) {
        onUpdate?.(`Dynamic step: ${step.description}`);
        const result = await this.executeDynamicStep(step, agentType, context, onUpdate);
        context.outputs[step.id] = result;
      }

      const lastStep = plan.steps[plan.steps.length - 1];
      return context.outputs[lastStep.id] || "Dynamic workflow completed.";
    } finally {
      this.telemetry.endSpan(span);
    }
  }

  private async executeDynamicStep(step: any, agentType: string, context: WorkflowContext, onUpdate?: (message: string) => void): Promise<string> {
    const span = this.telemetry.startSpan(`workflow:dynamic-step:${step.id}`);
    try {
      const service = subagents.createSubAgentService(this.ctx);
      return await service.callSubAgent(agentType, step.description, (event) => onUpdate?.(event.message));
    } finally {
      this.telemetry.endSpan(span);
    }
  }

  private async executeStep(step: WorkflowStep, context: WorkflowContext, onUpdate?: (message: string) => void): Promise<void> {
    const span = this.telemetry.startSpan(`workflow:step:${step.id}`);
    try {
      if (!step.agent || !step.prompt) {
        throw new Error(`Step ${step.id} must have both agent and prompt.`);
      }

      onUpdate?.(`Executing step ${step.id}...`);
      const prompt = this.resolveTemplate(step.prompt, context);
      const service = subagents.createSubAgentService(this.ctx);
      
      const result = await service.callSubAgent(step.agent, prompt, (event) => onUpdate?.(event.message));
      context.outputs[step.id] = result;
    } finally {
      this.telemetry.endSpan(span);
    }
  }

  private async executeParallel(step: WorkflowStep, context: WorkflowContext, onUpdate?: (message: string) => void): Promise<void> {
    const span = this.telemetry.startSpan(`workflow:parallel:${step.id}`);
    try {
      if (!step.parallel) return;

      onUpdate?.(`Executing parallel step ${step.id}...`);
      const results = await Promise.all(
        step.parallel.map(async (subStep) => {
          const subSpan = this.telemetry.startSpan(`workflow:parallel-step:${subStep.id}`, { parentSpanId: span.id });
          try {
            if (!subStep.agent || !subStep.prompt) {
              throw new Error(`Parallel step ${subStep.id} must have both agent and prompt.`);
            }

            const prompt = this.resolveTemplate(subStep.prompt, context);
            const service = subagents.createSubAgentService(this.ctx);
            const result = await service.callSubAgent(subStep.agent, prompt, (event) => {
              onUpdate?.(`[${subStep.id}] ${event.message}`);
            });
            return { id: subStep.id, output: result };
          } finally {
            this.telemetry.endSpan(subSpan);
          }
        })
      );

      for (const res of results) {
        context.outputs[`${step.id}.${res.id}`] = res.output;
      }
    } finally {
      this.telemetry.endSpan(span);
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
