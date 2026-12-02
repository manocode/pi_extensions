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

  // 1. Register general /workflow command
  pi.registerCommand(`workflow`, {
    description: `Run a workflow. Usage: /workflow [workflowName] [input]`,
    handler: async (args, ctx) => {
      const cwd = ctx.cwd || process.cwd();
      const dir = path.join(cwd, ".pi", "workflows");
      
      let workflowNames: string[] = [];
      try {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        workflowNames = entries
          .filter(entry => entry.isDirectory())
          .map(entry => entry.name);
      } catch {
        // Directory might not exist
      }

      if (!args) {
        const list = workflowNames.length > 0 ? workflowNames.join(", ") : "None found";
        ctx.ui.notify(`Available workflows:\n${list}\n\nUsage: /workflow <name> [input]`, "info");
        return;
      }

      const [workflowName, ...inputParts] = args.split(/\s+/);
      const input = inputParts.join(" ");

      if (!workflowNames.includes(workflowName)) {
        ctx.ui.notify(`Workflow '${workflowName}' not found. Available: ${workflowNames.join(", ")}`, "error");
        return;
      }

      if (!input) {
        ctx.ui.notify(`Usage: /workflow:${workflowName} [input]`, "info");
        return;
      }

      const engine = new WorkflowEngine(ctx);
      try {
        const result = await engine.execute(workflowName, input, (msg) => {
          ctx.ui.notify(msg, "info");
        });
        await pi.sendMessage({
          content: `Workflow ${workflowName} completed:\n\n${result}`,
          display: true,
          customType: "workflow",
          details: {},
        });
      } catch (e: any) {
        ctx.ui.notify(`Workflow error: ${e.message}`, "error");
      }
    },
  });

  // 2. Register specific /workflow:name commands based on initial discovery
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

  // 3. Register tool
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
        const result = await engine.execute(params.workflowName, params.input, _onUpdate);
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
