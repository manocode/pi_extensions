import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { GraphLoader } from '../src/application/graph-loader.js';

describe('GraphLoader', () => {
  const testRootDir = path.join(process.cwd(), 'tests/fixtures');
  const loader = new GraphLoader(testRootDir);

  beforeEach(() => {
    if (!fs.existsSync(testRootDir)) {
      fs.mkdirSync(testRootDir, { recursive: true });
    }
  });

  afterEach(() => {
    fs.rmSync(testRootDir, { recursive: true, force: true });
  });

  it('should load a valid graph definition', async () => {
    const graphName = 'valid-graph';
    const graphDir = path.join(testRootDir, '.pi', 'graphs', graphName);
    fs.mkdirSync(graphDir, { recursive: true });
    
    const definition = {
      name: 'Valid Graph',
      initialNode: 'start',
      nodes: [
        { id: 'start', type: 'output', config: { output: { message: 'done' } } }
      ],
      edges: []
    };
    
    const yaml = require('js-yaml');
    fs.writeFileSync(path.join(graphDir, 'GRAPH.yaml'), yaml.dump(definition));

    const result = await loader.loadGraph(graphName);
    expect(result.name).toBe('Valid Graph');
    expect(result.initialNode).toBe('start');
  });

  it('should throw error if graph file is missing', async () => {
    await expect(loader.loadGraph('missing-graph')).rejects.toThrow('Graph definition not found');
  });

  it('should throw error if initialNode is missing from nodes list', async () => {
    const graphName = 'invalid-initial-node';
    const graphDir = path.join(testRootDir, '.pi', 'graphs', graphName);
    fs.mkdirSync(graphDir, { recursive: true });
    
    const definition = {
      name: 'Invalid Initial Node Graph',
      initialNode: 'non-existent',
      nodes: [
        { id: 'start', type: 'output', config: { output: { message: 'done' } } }
      ],
      edges: []
    };
    
    const yaml = require('js-yaml');
    fs.writeFileSync(path.join(graphDir, 'GRAPH.yaml'), yaml.dump(definition));

    await expect(loader.loadGraph(graphName)).rejects.toThrow('Initial node non-existent not found in nodes list');
  });

  it('should throw error if name is missing', async () => {
    const graphName = 'no-name';
    const graphDir = path.join(testRootDir, '.pi', 'graphs', graphName);
    fs.mkdirSync(graphDir, { recursive: true });
    
    const definition = {
      initialNode: 'start',
      nodes: [{ id: 'start', type: 'output', config: { output: { message: 'done' } } }],
      edges: []
    };
    
    const yaml = require('js-yaml');
    fs.writeFileSync(path.join(graphDir, 'GRAPH.yaml'), yaml.dump(definition));

    await expect(loader.loadGraph(graphName)).rejects.toThrow('Graph definition must have a name');
  });
});
