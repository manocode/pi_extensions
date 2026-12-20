import { join } from 'node:path';
import { DefaultIdentityManager } from '@pi-extensions/identity';
import { DefaultTelemetryClient } from '@pi-extensions/observability';
import { DefaultToolRegistry } from '@pi-extensions/tools';
import { SubAgentService } from '../application/sub-agent-service.js';
import { DEFAULT_SUB_AGENT_CONFIG, type SubAgentServiceConfig, type SubAgentServiceContext } from '../domain/config.js';
import { findProjectRoot } from '../utils.js';
import { FileSubAgentRepository } from './file-sub-agent-repo.js';
import { PiSubAgentExecutor } from './pi-sub-agent-executor.js';

// Initializes and configures a SubAgentService with the provided context.
export function createSubAgentService(ctx: SubAgentServiceContext) {
    const cwd = ctx.cwd || process.cwd();
    const projectRoot = findProjectRoot(cwd) || cwd;
    const repo = new FileSubAgentRepository(join(projectRoot, '.pi', 'subagents'));

    const telemetry = ctx.telemetry ?? new DefaultTelemetryClient();
    const tools = ctx.tools ?? new DefaultToolRegistry();
    const identity = ctx.identity ?? new DefaultIdentityManager();
    const identityId = ctx.identityId ?? DEFAULT_SUB_AGENT_CONFIG.identityId;

    // Register the host identity explicitly so every sub-agent call has an authorization subject.
    if (!identity.getIdentity(identityId)) {
        identity.registerIdentity({
            id: identityId,
            name: identityId,
            roles: ['user'],
            attributes: {},
        });
    }

    const resolveModel = ctx.modelRegistry
        ? (modelId: string) =>
              ctx.modelRegistry?.getAll().find((model) => model.id === modelId || model.name === modelId)
        : undefined;

    const config: SubAgentServiceConfig = {
        cwd,
        sessionTtl: ctx.sessionTtl,
        pruneInterval: ctx.pruneInterval,
        executionTimeoutMs: ctx.executionTimeoutMs,
        identityId,
    };

    const executor = new PiSubAgentExecutor(
        cwd,
        telemetry,
        tools,
        identity,
        ctx.model,
        resolveModel,
        identityId,
        config.executionTimeoutMs,
    );
    return new SubAgentService(repo, executor, telemetry, config);
}
