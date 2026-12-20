import { join } from 'node:path';
import { DefaultIdentityManager } from '@pi-extensions/identity';
import { DefaultTelemetryClient } from '@pi-extensions/observability';
import { DefaultToolRegistry } from '@pi-extensions/tools';
import { AgentService } from '../application/agent-service.js';
import { type AgentServiceConfig, type AgentServiceContext, DEFAULT_AGENT_CONFIG } from '../domain/config.js';
import { findProjectRoot } from '../utils.js';
import { FileAgentRepository } from './file-agent-repo.js';
import { PiAgentExecutor } from './pi-agent-executor.js';

// Initializes and configures an AgentService with the provided context.
export function createAgentService(ctx: AgentServiceContext) {
    const cwd = ctx.cwd || process.cwd();
    const projectRoot = findProjectRoot(cwd) || cwd;
    const repo = new FileAgentRepository(join(projectRoot, '.pi', 'agents'));

    const telemetry = ctx.telemetry ?? new DefaultTelemetryClient();
    const tools = ctx.tools ?? new DefaultToolRegistry();
    const identity = ctx.identity ?? new DefaultIdentityManager();
    const identityId = ctx.identityId ?? DEFAULT_AGENT_CONFIG.identityId;

    // Register the host identity explicitly so every agent call has an authorization subject.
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

    const config: AgentServiceConfig = {
        cwd,
        sessionTtl: ctx.sessionTtl,
        pruneInterval: ctx.pruneInterval,
        executionTimeoutMs: ctx.executionTimeoutMs,
        identityId,
    };

    const executor = new PiAgentExecutor(
        cwd,
        telemetry,
        tools,
        identity,
        ctx.model,
        resolveModel,
        identityId,
        config.executionTimeoutMs,
    );
    return new AgentService(repo, executor, telemetry, config);
}
