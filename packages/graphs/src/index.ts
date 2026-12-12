import { type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { GraphLoader } from "./application/graph-loader.js";
import { GraphEngine } from "./application/graph-engine.js";
import { createSubAgentService } from "@pi-extensions/subagents";
import { WorkflowEngine } from "@pi-extensions/workflows";
import { TelemetryClient } from "@pi-extensions/observability";
import { DefaultPlanner } from "@pi-extensions/planning";
import * as fs from "node:fs";
import * as path from "node:path";

/**
 * Initializes the graphs extension by registering commands and tools.
 */
export default async function (pi: ExtensionAPI) {
  const loader = new GraphLoader();
  const subAgentService = createSubAgentService(pi);
  
  // Setup WorkflowEngine dependencies
  const telemetry = new TelemetryClient();
  const planner = new DefaultPlanner();
  const workflowEngine = new WorkflowEngine(pi, telemetry, planner);
  
  const engine = new GraphEngine(pi, loader, subAgentService, workflowEngine);

  // 6.1 Register dynamic commands for each graph
  try {
    const graphsDir = path.join(process.cwd(), '.pi', 'graphs');
    if (fs.existsSync(graphsDir)) {
      const graphs = fs.readdirSync(graphsDir);
      for (const graphName of graphs) {
        pi.registerCommand(`graph:${graphName}`, async (event, ctx) => {
          const input = event.text;
          try {
            const result = await engine.execute(graphName, input);
            ctx.reply(`Graph ${graphName} completed. Result: ${JSON.stringify(result)}`);
          } catch (e: any) {
            ctx.reply(`Error executing graph ${graphName}: ${e.message}`);
          }
        });
      }
    }
  } catch (e) {
    console.error(`[graphs] Failed to register dynamic commands: ${e}`);
  }

  // 6.2 Register the graph_run tool
  pi.registerTool({
    name: "graph_run",
    description: "Executes a predefined task graph by name with a given input",
    parameters: {
      type: "object",
      properties: {
        graphName: { type: "string", description: "The name of the graph to run" },
        input: { type: "string", description: "The input for the graph execution" },
      },
      required: ["graphName", "input"],
    },
    execute: async ({ graphName, input }) => {
      try {
        const result = await engine.execute(graphName, input);
        return { success: true, result };
      } catch (e: any) {
        return { success: false, error: e.message };
      }
    },
  });
}
