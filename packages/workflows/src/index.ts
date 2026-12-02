import { type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import fs from "node:fs/promises";
import path from "node:path";
import { WorkflowEngine } from "./application/workflow-engine.js";

export default async function (pi: ExtensionAPI) {
  // We use process.cwd() for initial command discovery.
  // Actual execution will use ctx.cwd for accuracy.
  const initialCwd = process.cwd();
  const workflowsDir = path.join(initialCwd, ".pi", "workflows");
  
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
        
        const engine = new WorkflowEngine(ctx);
        try {
          const result = await engine.execute(name, args, (msg) => {
            ctx.ui.notify(msg, "info");
          });
          await pi.sendMessage({
            content: `Workflow ${name} completed:\n\n${result}`,
            display: true,
            customType: "workflow",
            details: {},
          });
        } catch (e: any) {
          ctx.ui.notify(`Workflow error: ${e.message}`, "error");
        }
      },
    });
  }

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
      const engine = new WorkflowEngine(ctx);
      try {
        const result = await engine.execute(params.workflowName, params.input, (msg) => {
          _onUpdate?.({ content: [{ type: "text", text: msg }], details: undefined });
        });
        return {
          content: [{ type: "text", text: `Workflow ${params.workflowName} completed:\n\n${result}` }],
          details: {},
        };
      } catch (e: any) {
        return {
          content: [{ type: "text", text: `Error executing workflow ${params.workflowName}: ${e.message}` }],
          details: {},
        };
      }
    },
  });
}
