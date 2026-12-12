import * as fs from 'node:fs';
import * as path from 'node:path';
import * as yaml from 'js-yaml';
import { GraphDefinition } from '../domain/types.js';

/**
 * Loads and validates graph definitions from the filesystem.
 */
export class GraphLoader {
  constructor(private rootDir: string = process.cwd()) {}

  /**
   * Loads a graph definition by name.
   * @throws Error if graph is not found or invalid.
   */
  async loadGraph(graphName: string): Promise<GraphDefinition> {
    const graphPath = path.join(this.rootDir, '.pi', 'graphs', graphName, 'GRAPH.yaml');
    
    if (!fs.existsSync(graphPath)) {
      throw new Error(`Graph definition not found at ${graphPath}`);
    }

    const fileContents = fs.readFileSync(graphPath, 'utf8');
    const definition = yaml.load(fileContents) as GraphDefinition;

    this.validate(definition);
    
    return definition;
  }

  private validate(definition: GraphDefinition): void {
    if (!definition.name) {
      throw new Error('Graph definition must have a name.');
    }
    if (!definition.initialNode) {
      throw new Error('Graph definition must specify an initialNode.');
    }
    if (!definition.nodes || !Array.isArray(definition.nodes)) {
      throw new Error('Graph definition must contain a nodes array.');
    }
    if (!definition.nodes.some(node => node.id === definition.initialNode)) {
      throw new Error(`Initial node ${definition.initialNode} not found in nodes list.`);
    }
    if (!definition.edges || !Array.isArray(definition.edges)) {
      throw new Error('Graph definition must contain an edges array.');
    }
  }
}
