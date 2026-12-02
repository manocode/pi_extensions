import { type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import fs from "node:fs/promises";
import path from "node:path";
import { WorkflowEngine } from "./application/workflow-engine.js";

export default function (pi: ExtensionAPI) {
  
  pi.on("session_start", async (_event, ctx) => {
    try {
      const cwd = ctx.cwd || process.cwd();
      const workflowsDir = path.join(cwd, ".pi", "workflows");
      
      // Check if directory exists
      try {
        await fs.access(workflowsDir);
      } catch {
        return; // No workflows directory, nothing to register
      }

      const entries = await fs.readdir(workflowsDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const workflowName = entry.name;
          const yamlPath = path.join(workflowsDir, workflowName, "WORKFLOW.yaml");
          
          try {
            // We just want to check if the file exists and maybe get its description for the command
            // For simplicity, we'll register the command and let the engine load the YAML on call
            pi.registerCommand(`workflow:${workflowName}`, {
              description: `Run the ${workflowName} workflow`,
              handler: async (args, ctx) => {
                if (!args) {
                  ctx.ui.notify(`Usage: /workflow:${workflowName} [input]`, "info");
                  return;
                }
                
                const engine = new WorkflowEngine(ctx);
                try {
                  const result = await engine.execute(workflowName, args);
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
          } catch (e) {
            console.error(`[workflows] Failed to register workflow ${workflowName}: ${e}`);
          }
        }
      }
    } catch (e) {
      console.error(`[workflows] Failed to register workflows: ${e}`);
    }
  });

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
        const result = await engine.execute(params.workflowName, params.input);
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
