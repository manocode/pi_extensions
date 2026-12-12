import { type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import fs from "node:fs/promises";
import path from "node:path";
import { WorkflowEngine, type WorkflowProgress } from "./application/workflow-engine.js";
import { WorkflowTester } from "./application/workflow-tester.js";
import { DefaultTelemetryClient } from "@pi-extensions/observability";
import { findProjectRoot } from "../../subagents/src/index.js";

export { WorkflowEngine, WorkflowTester };

function renderProgressBar(progress: WorkflowProgress): string[] {
  const barWidth = 20;
  const filledWidth = Math.round((progress.currentStepIndex / progress.totalSteps) * barWidth);
  const emptyWidth = barWidth - filledWidth;
  
  const bar = "█".repeat(filledWidth) + "░".repeat(emptyWidth);
  const label = `${progress.workflowName} [${bar}] ${progress.currentStepIndex}/${progress.totalSteps} ${progress.currentStepName}`;
  
  return [label];
}

export default async function (pi: ExtensionAPI) {
  // Resolve the project root to ensure commands are registered regardless of current working directory.
  const root = findProjectRoot(process.cwd()) || process.cwd();
  const workflowsDir = path.join(root, ".pi", "workflows");
  
  let initialWorkflows: string[] = [];
  try {
    const entries = await fs.readdir(workflowsDir, { withFileTypes: true });
    initialWorkflows = entries
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name);
  } catch {
    // Workflows directory might not exist yet
  }

  // 1. Register specific /workflow:name commands based on initial discovery
  for (const name of initialWorkflows) {
    pi.registerCommand(`workflow:${name}`, {
      description: `Run the ${name} workflow`,
      handler: async (args, ctx) => {
        if (!args) {
          ctx.ui.notify(`Usage: /workflow:${name} [input]`, "info");
          return;
        }
        
        const engine = new WorkflowEngine(ctx, new DefaultTelemetryClient());
        try {
          const result = await engine.execute(name, args, (msg) => {
            ctx.ui.notify(msg, "info");
          }, (progress) => {
            ctx.ui.setWidget("workflow-progress", renderProgressBar(progress));
          });
          
          ctx.ui.setWidget("workflow-progress", undefined);
          
          await pi.sendMessage({
            content: `Workflow ${name} completed:\n\n${result}`,
            display: true,
            customType: "workflow",
            details: {},
          });
        } catch (e: any) {
          ctx.ui.setWidget("workflow-progress", undefined);
          ctx.ui.notify(`Workflow error: ${e.message}`, "error");
        }
      },
    });
  }

  // Register a general command to list all available workflows.
  pi.registerCommand("workflows", {
    description: "List all available workflows",
    handler: async (_args, ctx) => {
      const list = initialWorkflows.map(name => `- \`${name}\``).join("\n");
      await pi.sendMessage({
        content: `Available workflows:\n\n${list}`,
        display: true,
        details: {},
      });
    },
  });

  // 2. Register tool
  pi.registerTool({
    name: "workflow_run",
    label: "Run Workflow",
    description: "Run a predefined workflow by name. Workflows are stored in .pi/workflows/{workflow-name}/WORKFLOW.yaml",
    parameters: Type.Object({
      workflowName: Type.String({ description: "The name of the workflow to run" }),
      input: Type.String({ description: "The input parameters for the workflow" }),
    }),
    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      const engine = new WorkflowEngine(ctx, new DefaultTelemetryClient());
      try {
        const result = await engine.execute(params.workflowName, params.input, (msg) => {
          _onUpdate?.({ content: [{ type: "text", text: msg }], details: undefined });
        }, (progress) => {
          ctx.ui.setWidget("workflow-progress", renderProgressBar(progress));
        });
        
        ctx.ui.setWidget("workflow-progress", undefined);
        
        return {
          content: [{ type: "text", text: `Workflow ${params.workflowName} completed:\n\n${result}` }],
          details: {},
        };
      } catch (e: any) {
        ctx.ui.setWidget("workflow-progress", undefined);
        return {
          content: [{ type: "text", text: `Error executing workflow ${params.workflowName}: ${e.message}` }],
          details: {},
        };
      }
    },
  });
}
