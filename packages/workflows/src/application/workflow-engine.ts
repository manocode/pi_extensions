import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import { join } from 'node:path';
import type { AgentService } from '@pi-extensions/agents';
import * as agents from '@pi-extensions/agents';
import { assertResourceName, findProjectRoot, resolveWithin } from '@pi-extensions/agents';
import type { TelemetryClient } from '@pi-extensions/observability';
import { type Planner, TemplatePlanner } from '@pi-extensions/planning';
import type { ExtensionLayout } from '@pi-extensions/settings';
import yaml from 'js-yaml';
import type { WorkflowContext, WorkflowDefinition, WorkflowStep, WorkflowTUIState } from '../domain/types.js';

export interface WorkflowEngineContext {
    cwd?: string;
    /** Resolved storage layout. Defaults to the project's `.pi/workflows` directory. */
    layout?: ExtensionLayout;
}

// Orchestrates the execution of multi-step workflows defined in YAML, managing state and agent delegation.
export class WorkflowEngine {
    private readonly MAX_PARALLEL_AGENTS = 4;

    constructor(
        private readonly ctx: WorkflowEngineContext,
        private readonly telemetry: TelemetryClient,
        private readonly planner: Planner = new TemplatePlanner(),
    ) {}

    async loadWorkflow(workflowName: string): Promise<WorkflowDefinition> {
        assertResourceName(workflowName, 'workflow');
        const workflowDirs = this.resolveWorkflowDirs();

        for (const workflowDir of workflowDirs) {
            const filePath = resolveWithin(workflowDir, workflowName, 'WORKFLOW.yaml');
            if (!existsSync(filePath)) continue;

            const content = await fs.readFile(filePath, 'utf8');
            const definition: unknown = yaml.load(content);
            this.validateWorkflow(definition, workflowName);
            return definition;
        }

        throw new Error(`Workflow '${workflowName}' not found. Searched: ${workflowDirs.join(', ')}.`);
    }

    // Lists the workflow directories to search, highest precedence first.
    private resolveWorkflowDirs(): readonly string[] {
        if (this.ctx.layout) {
            return this.ctx.layout.dirs('workflows');
        }
        const cwd = findProjectRoot(this.ctx.cwd ?? process.cwd()) ?? this.ctx.cwd ?? process.cwd();
        return [join(cwd, '.pi', 'workflows')];
    }

    async execute(
        workflowName: string,
        input: string,
        onUpdate?: (message: string) => void,
        onProgress?: (state: WorkflowTUIState) => void,
    ): Promise<string> {
        const span = this.telemetry.startSpan(`workflow:execute:${workflowName}`, {
            attributes: { inputLength: input.length },
        });
        const tuiState: WorkflowTUIState = {
            workflowId: span.id,
            workflowName,
            steps: {},
            overallStatus: 'Running',
        };

        let service: AgentService | undefined;

        try {
            onUpdate?.(`Loading workflow ${workflowName}...`);
            const definition = await this.loadWorkflow(workflowName);
            const context: WorkflowContext = {
                input,
                outputs: {},
            };

            for (const step of definition.steps) {
                tuiState.steps[step.id] = { status: 'Pending' };
                if (step.parallel) {
                    for (const subStep of step.parallel) {
                        tuiState.steps[subStep.id] = { status: 'Pending' };
                    }
                }
            }

            service = agents.createAgentService(this.ctx);

            for (const step of definition.steps) {
                try {
                    if (step.parallel) {
                        await this.executeParallel(step, context, service, onUpdate, tuiState, onProgress);
                    } else {
                        await this.executeStep(step, context, service, onUpdate, tuiState, onProgress);
                    }
                } catch (error: unknown) {
                    const message = error instanceof Error ? error.message : String(error);
                    tuiState.overallStatus = 'Failed';
                    tuiState.steps[step.id] = {
                        ...tuiState.steps[step.id],
                        status: 'Failed',
                        endTime: new Date(),
                        error: message,
                    };
                    onProgress?.(tuiState);
                    throw error;
                }
            }

            tuiState.overallStatus = 'Completed';
            onProgress?.(tuiState);

            const lastStep = definition.steps[definition.steps.length - 1];
            return this.stringifyOutput(context.outputs[lastStep.id], 'Workflow completed with no output.');
        } catch (error) {
            tuiState.overallStatus = 'Failed';
            onProgress?.(tuiState);
            throw error;
        } finally {
            if (service) {
                await service.dispose();
            }
            this.telemetry.endSpan(span);
        }
    }

    async executeDynamic(goal: string, agentType: string, onUpdate?: (message: string) => void): Promise<string> {
        const span = this.telemetry.startSpan('workflow:executeDynamic', { attributes: { goalLength: goal.length } });
        let service: AgentService | undefined;

        try {
            onUpdate?.(`Generating dynamic plan for: ${goal}...`);
            const plan = await this.planner.createPlan(goal);
            const context: WorkflowContext = {
                input: goal,
                outputs: {},
            };

            service = agents.createAgentService(this.ctx);

            for (const step of plan.steps) {
                onUpdate?.(`Dynamic step: ${step.description}`);
                const result = await this.executeDynamicStep(step, agentType, context, service, onUpdate);
                context.outputs[step.id] = result;
            }

            if (plan.steps.length === 0) {
                throw new Error('Dynamic workflow plan must contain at least one step.');
            }
            const lastStep = plan.steps[plan.steps.length - 1];
            return this.stringifyOutput(context.outputs[lastStep.id], 'Dynamic workflow completed.');
        } finally {
            if (service) {
                await service.dispose();
            }
            this.telemetry.endSpan(span);
        }
    }

    private async executeDynamicStep(
        step: { id: string; description: string },
        agentType: string,
        _context: WorkflowContext,
        service: AgentService,
        onUpdate?: (message: string) => void,
    ): Promise<string> {
        const span = this.telemetry.startSpan(`workflow:dynamic-step:${step.id}`);
        try {
            return await service.callAgent(agentType, step.description, (event) => onUpdate?.(event.message));
        } finally {
            this.telemetry.endSpan(span);
        }
    }

    private async executeStep(
        step: WorkflowStep,
        context: WorkflowContext,
        service: AgentService,
        onUpdate?: (message: string) => void,
        tuiState?: WorkflowTUIState,
        onProgress?: (state: WorkflowTUIState) => void,
    ): Promise<void> {
        const startTime = new Date();
        const span = this.telemetry.startSpan(`workflow:step:${step.id}`);

        try {
            if (!step.agent || !step.prompt) {
                throw new Error(`Step '${step.id}' must have both agent and prompt.`);
            }

            if (tuiState) {
                tuiState.steps[step.id] = {
                    ...tuiState.steps[step.id],
                    status: 'Running',
                    startTime,
                };
                onProgress?.(tuiState);
            }

            onUpdate?.(`Executing step ${step.id}...`);
            const prompt = this.resolveTemplate(step.prompt, context);
            const result = await service.callAgent(step.agent, prompt, (event) => onUpdate?.(event.message));
            context.outputs[step.id] = result;

            const endTime = new Date();
            if (tuiState) {
                tuiState.steps[step.id] = {
                    ...tuiState.steps[step.id],
                    status: 'Completed',
                    endTime,
                    durationMs: endTime.getTime() - startTime.getTime(),
                    output: result,
                };
                onProgress?.(tuiState);
            }
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : String(error);
            const endTime = new Date();
            if (tuiState) {
                tuiState.steps[step.id] = {
                    ...tuiState.steps[step.id],
                    status: 'Failed',
                    endTime,
                    durationMs: endTime.getTime() - startTime.getTime(),
                    error: message,
                };
                onProgress?.(tuiState);
            }
            throw error;
        } finally {
            this.telemetry.endSpan(span);
        }
    }

    private async executeParallel(
        step: WorkflowStep,
        context: WorkflowContext,
        service: AgentService,
        onUpdate?: (message: string) => void,
        tuiState?: WorkflowTUIState,
        onProgress?: (state: WorkflowTUIState) => void,
    ): Promise<void> {
        const startTime = new Date();
        const span = this.telemetry.startSpan(`workflow:parallel:${step.id}`);

        try {
            if (!step.parallel) return;

            onUpdate?.(`Executing parallel step ${step.id}...`);

            if (tuiState) {
                tuiState.steps[step.id] = {
                    ...tuiState.steps[step.id],
                    status: 'Running',
                    startTime,
                };
                onProgress?.(tuiState);
            }

            const results = await this.mapWithConcurrency(step.parallel, this.MAX_PARALLEL_AGENTS, async (subStep) => {
                const subStartTime = new Date();
                const subSpan = this.telemetry.startSpan(`workflow:parallel-step:${subStep.id}`, {
                    parentSpanId: span.id,
                });

                try {
                    if (!subStep.agent || !subStep.prompt) {
                        throw new Error(`Parallel step '${subStep.id}' must have both agent and prompt.`);
                    }

                    if (tuiState) {
                        tuiState.steps[subStep.id] = {
                            ...tuiState.steps[subStep.id],
                            status: 'Running',
                            startTime: subStartTime,
                        };
                        onProgress?.(tuiState);
                    }

                    const prompt = this.resolveTemplate(subStep.prompt, context);
                    const result = await service.callAgent(subStep.agent, prompt, (event) => {
                        onUpdate?.(`[${subStep.id}] ${event.message}`);
                    });

                    const subEndTime = new Date();
                    if (tuiState) {
                        tuiState.steps[subStep.id] = {
                            ...tuiState.steps[subStep.id],
                            status: 'Completed',
                            endTime: subEndTime,
                            durationMs: subEndTime.getTime() - subStartTime.getTime(),
                            output: result,
                        };
                        onProgress?.(tuiState);
                    }

                    return { id: subStep.id, output: result };
                } catch (error: unknown) {
                    const message = error instanceof Error ? error.message : String(error);
                    const subEndTime = new Date();
                    if (tuiState) {
                        tuiState.steps[subStep.id] = {
                            ...tuiState.steps[subStep.id],
                            status: 'Failed',
                            endTime: subEndTime,
                            durationMs: subEndTime.getTime() - subStartTime.getTime(),
                            error: message,
                        };
                        onProgress?.(tuiState);
                    }
                    throw error;
                } finally {
                    this.telemetry.endSpan(subSpan);
                }
            });

            for (const result of results) {
                context.outputs[`${step.id}.${result.id}`] = result.output;
            }

            const endTime = new Date();
            if (tuiState) {
                tuiState.steps[step.id] = {
                    ...tuiState.steps[step.id],
                    status: 'Completed',
                    endTime,
                    durationMs: endTime.getTime() - startTime.getTime(),
                };
                onProgress?.(tuiState);
            }
        } catch (error) {
            const endTime = new Date();
            if (tuiState) {
                tuiState.steps[step.id] = {
                    ...tuiState.steps[step.id],
                    status: 'Failed',
                    endTime,
                    durationMs: endTime.getTime() - startTime.getTime(),
                };
                onProgress?.(tuiState);
            }
            throw error;
        } finally {
            this.telemetry.endSpan(span);
        }
    }

    private validateWorkflow(definition: unknown, workflowName: string): asserts definition is WorkflowDefinition {
        if (!definition || typeof definition !== 'object') {
            throw new Error(`Workflow '${workflowName}' must be a YAML object.`);
        }

        const candidate = definition as Partial<WorkflowDefinition>;
        if (typeof candidate.name !== 'string' || candidate.name.trim() === '') {
            throw new Error('Workflow definition must have a name.');
        }
        if (!Array.isArray(candidate.steps) || candidate.steps.length === 0) {
            throw new Error('Workflow definition must contain at least one step.');
        }

        const stepIds = new Set<string>();
        const registerStep = (step: WorkflowStep) => {
            if (!step || typeof step !== 'object' || typeof step.id !== 'string' || step.id.trim() === '') {
                throw new Error('Every workflow step must have a non-empty string id.');
            }
            if (stepIds.has(step.id)) {
                throw new Error(`Duplicate workflow step id '${step.id}'.`);
            }
            stepIds.add(step.id);
        };

        for (const step of candidate.steps) {
            registerStep(step);
            if (step.parallel) {
                if (!Array.isArray(step.parallel) || step.parallel.length === 0) {
                    throw new Error(`Parallel step '${step.id}' must contain at least one sub-step.`);
                }
                for (const subStep of step.parallel) {
                    registerStep(subStep);
                }
            } else if (!step.agent || !step.prompt) {
                throw new Error(`Step '${step.id}' must have both agent and prompt.`);
            }
        }
    }

    private stringifyOutput(value: unknown, fallback: string): string {
        if (typeof value === 'string') return value;
        if (value === undefined || value === null) return fallback;
        return JSON.stringify(value);
    }

    private resolveTemplate(template: string, context: WorkflowContext): string {
        return template.replace(/\{\{(.+?)\}\}/g, (_, key: string) => {
            if (key === 'input') return context.input;

            const cleanKey = key.endsWith('.output') ? key.slice(0, -7) : key;
            const value = context.outputs[cleanKey];
            if (value === undefined) {
                throw new Error(
                    `Missing workflow template value '{{${key}}}'. Available outputs: ${Object.keys(context.outputs).join(', ') || 'none'}.`,
                );
            }
            return String(value);
        });
    }

    private async mapWithConcurrency<T, R>(
        items: readonly T[],
        limit: number,
        fn: (item: T, index: number) => Promise<R>,
    ): Promise<R[]> {
        const results = new Array<R>(items.length);
        let nextIndex = 0;
        let firstError: unknown;
        const workerCount = Math.min(limit, items.length);

        const workers = Array.from({ length: workerCount }, async () => {
            while (true) {
                if (firstError !== undefined) return;
                const index = nextIndex++;
                if (index >= items.length) return;
                try {
                    results[index] = await fn(items[index], index);
                } catch (error) {
                    firstError = error;
                    return;
                }
            }
        });

        await Promise.all(workers);
        if (firstError !== undefined) throw firstError;
        return results;
    }
}
