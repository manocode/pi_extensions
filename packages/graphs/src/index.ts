import * as fs from 'node:fs';
import { defineTool, type ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { createAgentService, findProjectRoot } from '@pi-extensions/agents';
import { DefaultTelemetryClient } from '@pi-extensions/observability';
import { TemplatePlanner } from '@pi-extensions/planning';
import { loadExtensionLayout } from '@pi-extensions/settings';
import { WorkflowEngine } from '@pi-extensions/workflows';
import { Type } from 'typebox';
import { GraphEngine } from './application/graph-engine.js';
import { GraphLoader } from './application/graph-loader.js';

export { GraphEngine } from './application/graph-engine.js';
export { GraphLoader } from './application/graph-loader.js';
export * from './domain/types.js';

/**
 * Initializes the graphs extension by registering commands and tools.
 */
export default async function (pi: ExtensionAPI) {
    const root = findProjectRoot(process.cwd()) || process.cwd();
    const layout = loadExtensionLayout({ cwd: root });
    const loader = new GraphLoader(layout.dirs('graphs'));
    const telemetry = new DefaultTelemetryClient();
    const planner = new TemplatePlanner();
    const agentService = createAgentService({ cwd: root, layout });
    const workflowEngine = new WorkflowEngine({ cwd: root, layout }, telemetry, planner);
    const engine = new GraphEngine(loader, agentService, workflowEngine);

    pi.on('session_shutdown', async () => {
        await agentService.dispose();
    });

    // Register dynamic commands for each graph.
    try {
        const graphs = new Set<string>();
        for (const graphsDir of layout.dirs('graphs')) {
            if (!fs.existsSync(graphsDir)) continue;
            for (const entry of fs.readdirSync(graphsDir, { withFileTypes: true })) {
                if (entry.isDirectory()) graphs.add(entry.name);
            }
        }

        for (const graphName of graphs) {
            pi.registerCommand(`graph:${graphName}`, {
                description: `Run the graph ${graphName}`,
                handler: async (args, ctx) => {
                    try {
                        const result = await engine.execute(graphName, args, ctx.ui);
                        const text = result.result ?? JSON.stringify(result.outputs);
                        ctx.ui.notify(`Graph ${graphName} completed. Result: ${text}`, 'info');
                    } catch (error: unknown) {
                        const message = error instanceof Error ? error.message : String(error);
                        ctx.ui.notify(`Error executing graph ${graphName}: ${message}`, 'error');
                    }
                },
            });
        }
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[graphs] Failed to register dynamic commands: ${message}`);
    }

    pi.registerTool(
        defineTool({
            name: 'graph_run',
            label: 'Run Graph',
            description: 'Executes a predefined task graph by name with a given input',
            parameters: Type.Object({
                graphName: Type.String({ description: 'The name of the graph to run' }),
                input: Type.String({ description: 'The input for the graph execution' }),
            }),
            execute: async (_toolCallId, params, _signal, _onUpdate, ctx) => {
                try {
                    const result = await engine.execute(params.graphName, params.input, ctx.ui);
                    return {
                        content: [{ type: 'text', text: result.result ?? JSON.stringify(result.outputs) }],
                        details: { outputs: result.outputs },
                    };
                } catch (error: unknown) {
                    const message = error instanceof Error ? error.message : String(error);
                    return {
                        content: [{ type: 'text', text: `Error: ${message}` }],
                        details: {},
                    };
                }
            },
        }),
    );
}
