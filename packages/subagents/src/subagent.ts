import { FileSubAgentRepository } from "./infrastructure/file-sub-agent-repo.js";
import { PiSubAgentExecutor } from "./infrastructure/pi-sub-agent-executor.js";
import { SubAgentService } from "./application/sub-agent-service.js";
import { findProjectRoot } from "./utils.js";
import { join } from "node:path";

export function createSubAgentService(ctx: any) {
  const cwd = ctx.cwd || process.cwd();
  const projectRoot = findProjectRoot(cwd) || cwd;
  const repo = new FileSubAgentRepository(join(projectRoot, ".pi", "subagents"));
  const currentModel = ctx.model || ctx.modelId;
  const executor = new PiSubAgentExecutor(cwd, currentModel);
  return new SubAgentService(repo, executor);
}