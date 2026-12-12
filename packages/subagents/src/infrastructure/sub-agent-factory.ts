import { FileSubAgentRepository } from "./file-sub-agent-repo.js";
import { PiSubAgentExecutor } from "./pi-sub-agent-executor.js";
import { SubAgentService } from "../application/sub-agent-service.js";
import { findProjectRoot } from "../utils.js";
import { join } from "node:path";
import { SubAgentServiceConfig, SubAgentServiceContext, DEFAULT_SUB_AGENT_CONFIG } from "../domain/config.js";
import { DefaultTelemetryClient } from "@pi-extensions/observability";
import { DefaultToolRegistry } from "@pi-extensions/tools";
import { DefaultIdentityManager } from "@pi-extensions/identity";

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
  
  const telemetry = new DefaultTelemetryClient();
  const tools = new DefaultToolRegistry();
  const identity = new DefaultIdentityManager();
  
  // Pass the model value and provider from context if available
  const executor = new PiSubAgentExecutor(cwd, telemetry, tools, identity, modelValue as string | { id: string }, ctx.provider);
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
