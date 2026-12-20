import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { TelemetryClient } from '@pi-extensions/observability';
import * as yaml from 'js-yaml';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WorkflowEngine } from '../src/application/workflow-engine.js';

const telemetry: TelemetryClient = {
    startSpan: () => ({ id: 'span', name: 'test', startTime: Date.now(), attributes: {} }),
    endSpan: () => undefined,
    recordEvent: () => undefined,
    log: () => undefined,
};

describe('WorkflowEngine loading', () => {
    let root: string;
    let engine: WorkflowEngine;

    beforeEach(async () => {
        root = await mkdtemp(path.join(tmpdir(), 'pi-workflows-'));
        await mkdir(path.join(root, '.pi'), { recursive: true });
        engine = new WorkflowEngine({ cwd: root }, telemetry);
    });

    afterEach(async () => {
        await rm(root, { recursive: true, force: true });
    });

    async function writeWorkflow(name: string, definition: unknown): Promise<void> {
        const dir = path.join(root, '.pi', 'workflows', name);
        await mkdir(dir, { recursive: true });
        await writeFile(path.join(dir, 'WORKFLOW.yaml'), yaml.dump(definition), 'utf8');
    }

    it('loads a valid workflow', async () => {
        await writeWorkflow('valid', {
            name: 'Valid',
            description: 'A valid workflow',
            steps: [{ id: 'step1', agent: 'coder', prompt: 'Do work', sequential: true }],
        });

        const workflow = await engine.loadWorkflow('valid');
        expect(workflow.name).toBe('Valid');
        expect(workflow.steps).toHaveLength(1);
    });

    it('rejects an empty workflow', async () => {
        await writeWorkflow('empty', { name: 'Empty', steps: [] });
        await expect(engine.loadWorkflow('empty')).rejects.toThrow(
            'Workflow definition must contain at least one step.',
        );
    });

    it('rejects duplicate step ids', async () => {
        await writeWorkflow('duplicate', {
            name: 'Duplicate',
            steps: [
                { id: 'step1', agent: 'coder', prompt: 'One', sequential: true },
                { id: 'step1', agent: 'coder', prompt: 'Two', sequential: true },
            ],
        });

        await expect(engine.loadWorkflow('duplicate')).rejects.toThrow("Duplicate workflow step id 'step1'.");
    });

    it.each(['..', '../etc', 'a/b', 'a\\b', '.hidden', ''])('rejects unsafe workflow name %j', async (name) => {
        await expect(engine.loadWorkflow(name)).rejects.toThrow('Invalid workflow name');
    });

    it('searches later workflow directories and lets the first one win', async () => {
        const globalRoot = await mkdtemp(path.join(tmpdir(), 'pi-workflows-global-'));
        const layered = new WorkflowEngine(
            {
                cwd: root,
                layout: {
                    mode: 'Global',
                    layers: [
                        { scope: 'Project', baseDir: path.join(root, '.pi') },
                        { scope: 'Global', baseDir: globalRoot },
                    ],
                    writeLayer: { scope: 'Global', baseDir: globalRoot },
                    baseDirs: [path.join(root, '.pi'), globalRoot],
                    writeBaseDir: globalRoot,
                    dirs: (kind) => [path.join(root, '.pi', kind), path.join(globalRoot, kind)],
                    writeDir: (kind) => path.join(globalRoot, kind),
                },
            },
            telemetry,
        );
        const write = async (baseDir: string, name: string): Promise<void> => {
            const dir = path.join(baseDir, 'workflows', name);
            await mkdir(dir, { recursive: true });
            await writeFile(
                path.join(dir, 'WORKFLOW.yaml'),
                yaml.dump({
                    name: `Shared ${baseDir}`,
                    steps: [{ id: 'step1', agent: 'coder', prompt: 'Do work', sequential: true }],
                }),
                'utf8',
            );
        };

        await write(globalRoot, 'shared');
        try {
            await expect(layered.loadWorkflow('shared')).resolves.toMatchObject({ name: `Shared ${globalRoot}` });

            await write(path.join(root, '.pi'), 'shared');
            const definition = await layered.loadWorkflow('shared');
            expect(definition.name).toBe(`Shared ${path.join(root, '.pi')}`);
        } finally {
            await rm(globalRoot, { recursive: true, force: true });
        }
    });
});
