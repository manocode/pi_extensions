import { FileSubAgentRepository } from "./infrastructure/file-sub-agent-repo.js";
import { PiSubAgentExecutor } from "./infrastructure/pi-sub-agent-executor.js";
import { SubAgentService } from "./application/sub-agent-service.js";
import { findProjectRoot } from "./utils.js";
import { join } from "node:path";
import { SubAgentServiceConfig, SubAgentServiceContext, DEFAULT_SUB_AGENT_CONFIG } from "./domain/config.js";

// Initializes and configures a SubAgentService with the provided context.
export function createSubAgentService(ctx: SubAgentServiceContext) {
  const modelFromCtx = (ctx as any).model;
  const modelIdFromCtx = (ctx as any).modelId;
  const providerFromCtx = (ctx as any).provider;
  
  // Use the model object from ctx if available, otherwise resolve to a string
  const modelValue = modelFromCtx || (modelIdFromCtx || DEFAULT_SUB_AGENT_CONFIG.model);

  const config: SubAgentServiceConfig = {
    cwd: ctx.cwd,
    model: typeof modelValue === 'string' ? modelValue : (modelValue as any)?.id,
    modelId: modelIdFromCtx,
    sessionTtl: ctx.sessionTtl,
    pruneInterval: ctx.pruneInterval,
  };

  const cwd = config.cwd || process.cwd();
  const projectRoot = findProjectRoot(cwd) || cwd;
  const repo = new FileSubAgentRepository(join(projectRoot, ".pi", "subagents"));
  
  // Pass the full modelValue (could be string or object) and provider
  const executor = new PiSubAgentExecutor(cwd, modelValue as any, providerFromCtx);
  return new SubAgentService(repo, executor, config);
}