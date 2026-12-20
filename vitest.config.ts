import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

const packageSource = (name: string) => resolve(process.cwd(), 'packages', name, 'src', 'index.ts');

export default defineConfig({
    resolve: {
        alias: {
            '@pi-extensions/connectors': packageSource('connectors'),
            '@pi-extensions/evaluation': packageSource('evaluation'),
            '@pi-extensions/graphs': packageSource('graphs'),
            '@pi-extensions/identity': packageSource('identity'),
            '@pi-extensions/memory': packageSource('memory'),
            '@pi-extensions/observability': packageSource('observability'),
            '@pi-extensions/planning': packageSource('planning'),
            '@pi-extensions/settings': packageSource('settings'),
            '@pi-extensions/agents': packageSource('agents'),
            '@pi-extensions/tools': packageSource('tools'),
            '@pi-extensions/workflows': packageSource('workflows'),
        },
    },
    test: {
        globals: true,
        environment: 'node',
        include: ['packages/**/tests/**/*.test.ts', 'tests/**/*.test.ts'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'lcov'],
            include: ['packages/*/src/**/*.ts'],
            exclude: ['packages/*/src/**/index.ts', 'packages/*/src/**/*.d.ts'],
        },
    },
});
