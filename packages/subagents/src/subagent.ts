import { FileSubAgentRepository } from "./infrastructure/file-sub-agent-repo.js";
import { PiSubAgentExecutor } from "./infrastructure/pi-sub-agent-executor.js";
import { SubAgentService } from "./application/sub-agent-service.js";
import { findProjectRoot } from "./utils.js";
import { join } from "node:path";
import { SubAgentServiceConfig, SubAgentServiceContext, DEFAULT_SUB_AGENT_CONFIG } from "./domain/config.js";
import { ConsoleTelemetryClient } from "@pi-extensions/observability";

const serviceCache = new WeakMap<SubAgentServiceContext, SubAgentService>();

// Initializes and configures a SubAgentService with the provided context.
export function createSubAgentService(ctx: SubAgentServiceContext) {
  // Resolve the model value: prefer ctx.model, then ctx.modelId, then default.
  const modelValue = ctx.model || ctx.modelId || DEFAULT_SUB_AGENT_CONFIG.model;

  const config: SubAgentServiceConfig = {
    cwd: ctx.cwd,
    model: typeof modelValue === 'string' ? modelValue : (modelValue as { id: string })?.id,
    modelId: ctx.modelId,
    sessionTtl: ctx.sessionTtl,
    pruneInterval: ctx.pruneInterval,
  };

  const cwd = config.cwd || process.cwd();
  const projectRoot = findProjectRoot(cwd) || cwd;
  const repo = new FileSubAgentRepository(join(projectRoot, ".pi", "subagents"));
  
  // Pass the model value and provider from context if available
  const executor = new PiSubAgentExecutor(cwd, modelValue as string | { id: string }, ctx.provider);
  const telemetry = new ConsoleTelemetryClient();
  return new SubAgentService(repo, executor, telemetry, config);
}

// Retrieves an existing SubAgentService for the given context, or creates a new one.
export function getOrCreateSubAgentService(ctx: SubAgentServiceContext): SubAgentService {
  let service = serviceCache.get(ctx);
  if (!service) {
    service = createSubAgentService(ctx);
    serviceCache.set(ctx, service);
  }
  return service;
}
