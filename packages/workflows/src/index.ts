import fs from 'node:fs/promises';
import { defineTool, type ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { findProjectRoot } from '@pi-extensions/agents';
import { DefaultTelemetryClient } from '@pi-extensions/observability';
import { loadExtensionLayout } from '@pi-extensions/settings';
import { Type } from 'typebox';
import { WorkflowEngine } from './application/workflow-engine.js';
import { WorkflowTester } from './application/workflow-tester.js';
import type { WorkflowTUIState } from './domain/types.js';

export { WorkflowEngine, WorkflowTester };

function errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

function renderProgressBar(progress: WorkflowTUIState): string[] {
    const barWidth = 20;
    const steps = Object.values(progress.steps);
    const totalSteps = steps.length || 1;
    const completedSteps = steps.filter((step) => step.status === 'Completed').length;
    const currentStepName =
        Object.entries(progress.steps).find(([, step]) => step.status === 'Running')?.[0] ?? progress.overallStatus;
    const filledWidth = Math.round((completedSteps / totalSteps) * barWidth);
    const emptyWidth = barWidth - filledWidth;

    const bar = '█'.repeat(filledWidth) + '░'.repeat(emptyWidth);
    const label = `${progress.workflowName} [${bar}] ${completedSteps}/${totalSteps} ${currentStepName}`;

    return [label];
}

export default async function (pi: ExtensionAPI) {
    // Resolve the project root to ensure commands are registered regardless of current working directory.
    const root = findProjectRoot(process.cwd()) || process.cwd();
    const layout = loadExtensionLayout({ cwd: root });

    const initialWorkflows: string[] = [];
    const discovered = new Set<string>();
    for (const workflowsDir of layout.dirs('workflows')) {
        try {
            const entries = await fs.readdir(workflowsDir, { withFileTypes: true });
            for (const entry of entries) {
                if (!entry.isDirectory() || discovered.has(entry.name)) continue;
                discovered.add(entry.name);
                initialWorkflows.push(entry.name);
            }
        } catch {
            // This scope has no workflows directory
        }
    }

    // 1. Register specific /workflow:name commands based on initial discovery
    for (const name of initialWorkflows) {
        pi.registerCommand(`workflow:${name}`, {
            description: `Run the ${name} workflow`,
            handler: async (args, ctx) => {
                if (!args) {
                    ctx.ui.notify(`Usage: /workflow:${name} [input]`, 'info');
                    return;
                }

                const engine = new WorkflowEngine({ cwd: ctx.cwd, layout }, new DefaultTelemetryClient());
                try {
                    const result = await engine.execute(
                        name,
                        args,
                        (msg) => {
                            ctx.ui.notify(msg, 'info');
                        },
                        (progress) => {
                            ctx.ui.setWidget('workflow-progress', renderProgressBar(progress));
                        },
                    );

                    ctx.ui.setWidget('workflow-progress', undefined);

                    await pi.sendMessage({
                        content: `Workflow ${name} completed:\n\n${result}`,
                        display: true,
                        customType: 'workflow',
                        details: {},
                    });
                } catch (error: unknown) {
                    ctx.ui.setWidget('workflow-progress', undefined);
                    ctx.ui.notify(`Workflow error: ${errorMessage(error)}`, 'error');
                }
            },
        });
    }

    // Register a general command to list all available workflows.
    pi.registerCommand('workflows', {
        description: 'List all available workflows',
        handler: async () => {
            const list = initialWorkflows.map((name) => `- \`${name}\``).join('\n');
            await pi.sendMessage({
                content: `Available workflows:\n\n${list}`,
                display: true,
                customType: 'workflows',
                details: {},
            });
        },
    });

    // 2. Register tool
    pi.registerTool(
        defineTool({
            name: 'workflow_run',
            label: 'Run Workflow',
            description:
                'Run a predefined workflow by name. Workflows live in .pi/workflows/{workflow-name}/WORKFLOW.yaml or, with piExtensions.location set to Global, in ~/.pi/extensions/workflows/{workflow-name}/WORKFLOW.yaml',
            parameters: Type.Object({
                workflowName: Type.String({ description: 'The name of the workflow to run' }),
                input: Type.String({ description: 'The input parameters for the workflow' }),
            }),
            async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
                const engine = new WorkflowEngine({ cwd: ctx.cwd, layout }, new DefaultTelemetryClient());
                try {
                    const result = await engine.execute(
                        params.workflowName,
                        params.input,
                        (msg) => {
                            _onUpdate?.({ content: [{ type: 'text', text: msg }], details: undefined });
                        },
                        (progress) => {
                            ctx.ui.setWidget('workflow-progress', renderProgressBar(progress));
                        },
                    );

                    ctx.ui.setWidget('workflow-progress', undefined);

                    return {
                        content: [{ type: 'text', text: `Workflow ${params.workflowName} completed:\n\n${result}` }],
                        details: {},
                    };
                } catch (error: unknown) {
                    ctx.ui.setWidget('workflow-progress', undefined);
                    return {
                        content: [
                            {
                                type: 'text',
                                text: `Error executing workflow ${params.workflowName}: ${errorMessage(error)}`,
                            },
                        ],
                        details: {},
                    };
                }
            },
        }),
    );
}
