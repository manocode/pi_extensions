import { resolve, sep } from 'node:path';

const RESOURCE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

/**
 * Validates a user-supplied graph, workflow, or agent name before it is used in a path.
 */
export function assertResourceName(name: string, kind = 'resource'): void {
    if (!RESOURCE_NAME_PATTERN.test(name)) {
        throw new Error(`Invalid ${kind} name '${name}'. Use 1-64 letters, digits, underscores, or hyphens.`);
    }
}

/**
 * Resolves a path under a root directory and rejects traversal outside that root.
 */
export function resolveWithin(rootDir: string, ...segments: string[]): string {
    const root = resolve(rootDir);
    const target = resolve(root, ...segments);
    if (target !== root && !target.startsWith(root + sep)) {
        throw new Error(`Resolved path escapes root directory: ${target}`);
    }
    return target;
}
