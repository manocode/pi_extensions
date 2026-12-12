import { type ExtensionAPI, defineTool } from "@earendil-works/pi-coding-agent";
import { GraphLoader } from "./application/graph-loader.js";
import { GraphEngine } from "./application/graph-engine.js";
import { createSubAgentService, findProjectRoot } from "../../subagents/src/index.js";
import { WorkflowEngine } from "@pi-extensions/workflows";
import { DefaultTelemetryClient } from "@pi-extensions/observability";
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
  const telemetry = new DefaultTelemetryClient();
  const planner = new DefaultPlanner();
  const workflowEngine = new WorkflowEngine(pi, telemetry, planner);
  
  const engine = new GraphEngine(pi, loader, subAgentService, workflowEngine);

  // 6.1 Register dynamic commands for each graph
  try {
    const root = findProjectRoot(process.cwd()) || process.cwd();
    const graphsDir = path.join(root, '.pi', 'graphs');
    if (fs.existsSync(graphsDir)) {
      const graphs = fs.readdirSync(graphsDir);
      for (const graphName of graphs) {
        pi.registerCommand(`graph:${graphName}`, {
          description: `Run the graph ${graphName}`,
          handler: async (args, ctx) => {
            try {
              const result = await engine.execute(graphName, args);
              ctx.ui.notify(`Graph ${graphName} completed. Result: ${JSON.stringify(result)}`, "info");
            } catch (e: any) {
              ctx.ui.notify(`Error executing graph ${graphName}: ${e.message}`, "error");
            }
          },
        });
      }
    }
  } catch (e) {
    console.error(`[graphs] Failed to register dynamic commands: ${e}`);
  }

  // 6.2 Register the graph_run tool
  pi.registerTool(defineTool({
    name: "graph_run",
    label: "Run Graph",
    description: "Executes a predefined task graph by name with a given input",
    parameters: {
      type: "object",
      properties: {
        graphName: { type: "string", description: "The name of the graph to run" },
        input: { type: "string", description: "The input for the graph execution" },
      },
      required: ["graphName", "input"],
    },
    execute: async (_toolCallId, params, _signal, _onUpdate, ctx) => {
      try {
        const result = await engine.execute(params.graphName, params.input);
        return { content: [{ type: "text", text: JSON.stringify(result) }], details: {} };
      } catch (e: any) {
        return { content: [{ type: "text", text: `Error: ${e.message}` }], details: {} };
      }
    },
  }));
}
