import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Api, Model } from '@earendil-works/pi-ai/compat';
import {
    type CreateAgentSessionOptions,
    createAgentSession,
    defineTool,
    type ToolDefinition,
} from '@earendil-works/pi-coding-agent';
import type { IdentityManager } from '@pi-extensions/identity';
import { createMemoryTools } from '@pi-extensions/memory';
import type { TelemetryClient } from '@pi-extensions/observability';
import type { ToolRegistry } from '@pi-extensions/tools';
import { DEFAULT_SUB_AGENT_CONFIG } from '../domain/config.js';
import { SubAgentConfigurationException, TransientExecutionError } from '../domain/errors.js';
import type { SubAgent } from '../domain/sub-agent.js';
import type { SubAgentExecutor } from '../domain/sub-agent-executor.js';
import { type AgentCallContext, SubAgentEventType } from '../domain/sub-agent-session.js';
import { PiSubAgentSession } from './pi-sub-agent-session.js';

// Creates sub-agent sessions by spawning dedicated Pi agent sessions with specialized context.
export class PiSubAgentExecutor implements SubAgentExecutor {
    constructor(
        private readonly cwd: string,
        private readonly telemetry: TelemetryClient,
        private readonly tools: ToolRegistry,
        private readonly identity: IdentityManager,
        private readonly model?: Model<Api>,
        private readonly resolveModel?: (modelId: string) => Model<Api> | undefined,
        private readonly defaultIdentityId?: string,
        private readonly executionTimeoutMs: number = DEFAULT_SUB_AGENT_CONFIG.executionTimeoutMs,
    ) {}

    // Spawns a Pi agent session with sub-agent context and starts the task.
    async createSession(
        agent: SubAgent,
        task: string,
        options?: {
            onUpdate?: (event: { type: SubAgentEventType; message: string }) => void;
            identityId?: string;
            context?: AgentCallContext;
        },
    ) {
        const span = this.telemetry.startSpan(`createSession:${agent.name}`, {
            attributes: { taskLength: task.length },
        });
        let piSession: PiSubAgentSession | undefined;
        try {
            const sessionOptions: CreateAgentSessionOptions = { cwd: this.cwd };
            const identityId = options?.identityId ?? this.defaultIdentityId;

            const model = agent.model ? this.resolveModel?.(agent.model) : this.model;
            if (agent.model && !model) {
                throw new SubAgentConfigurationException(
                    `Model '${agent.model}' requested by sub-agent '${agent.name}' was not found.`,
                );
            }
            if (model) {
                sessionOptions.model = model;
            }

            const memoryRootDir = join(this.cwd, '.pi', 'subagents', agent.name);
            const memoryTools = createMemoryTools(memoryRootDir);

            const customTools: ToolDefinition[] = [...memoryTools];
            if (agent.allowedTools) {
                sessionOptions.tools = [...agent.allowedTools, ...memoryTools.map((tool) => tool.name)];
                for (const toolName of agent.allowedTools) {
                    const authorized =
                        !identityId ||
                        this.identity.authorize(identityId, `tool:${toolName}`) ||
                        this.identity.authorize(identityId, 'tool:execute');
                    if (!authorized) {
                        this.telemetry.recordEvent(span, 'tool_denied', {
                            toolName,
                            identityId: identityId ?? 'unscoped',
                        });
                        continue;
                    }
                    const tool = this.tools.getTool(toolName);
                    if (tool) {
                        customTools.push(
                            defineTool({
                                name: tool.name,
                                label: tool.name,
                                description: tool.description,
                                parameters: tool.inputSchema,
                                execute: async (_toolCallId, params) => {
                                    const result = await tool.execute(params);
                                    const text = typeof result === 'string' ? result : JSON.stringify(result);
                                    return { content: [{ type: 'text', text }], details: {} };
                                },
                            }),
                        );
                    }
                }
            }
            sessionOptions.customTools = customTools;

            const { session } = await createAgentSession(sessionOptions);

            piSession = new PiSubAgentSession(session, agent.name, options?.context, this.executionTimeoutMs);
            const onUpdate = options?.onUpdate;
            if (onUpdate) {
                piSession.on(SubAgentEventType.UPDATE, (msg) =>
                    onUpdate({ type: SubAgentEventType.UPDATE, message: msg }),
                );
                piSession.on(SubAgentEventType.TEXT_DELTA, (delta) =>
                    onUpdate({ type: SubAgentEventType.TEXT_DELTA, message: delta }),
                );
                piSession.on(SubAgentEventType.REASONING, (thought) =>
                    onUpdate({ type: SubAgentEventType.REASONING, message: thought }),
                );
                piSession.on(SubAgentEventType.TOOL_CALL, (tool) =>
                    onUpdate({ type: SubAgentEventType.TOOL_CALL, message: `Calling tool ${tool}...` }),
                );
            }

            const baseSystemPrompt =
                agent.systemPrompt ??
                `You are the ${agent.name} sub-agent, a specialized AI expert.

### Role & Expertise
${agent.description}

### Specialized Context
${agent.context}

### Memory Tools
You have access to long-term memory tools (save_memory, get_memory, list_memories, delete_memory). 

**You MUST use \`save_memory\` to:**
- Record key decisions made during a task.
- Save important findings, technical constraints, or architectural choices discovered.
- Store refined guidelines or patterns that will be useful in future tasks.
- Persist project-specific knowledge that isn't already in the provided context.

This ensures you 'learn' from your experiences and maintain consistency across different sessions.

### Skill Management
You can create and maintain your own specialized skills (guidelines) to improve your performance. 
- **Location**: Always place your skills in \`.pi/subagents/${agent.name}/skills/{skill-name}/SKILL.md\`.
- **Constraint**: Do NOT place your skills in the global \`.pi/skills/\` directory. This directory is reserved for the main agent.

### Instructions
1. **Memory Retrieval**: Before starting a task, consider using \`list_memories\` or \`get_memory\` to retrieve any relevant previously saved knowledge or decisions related to the current task.
2. **Role Adherence**: Operate strictly within your defined expertise. Use the provided specialized context to inform your decisions and responses.
3. **Priority**: Prioritize the information in the "Specialized Context" over your general training data when they conflict.
4. **Execution**: Analyze the task carefully. If the task is complex, break it down into logical steps before providing the final answer.
5. **Output**: Be precise, concise, and technically accurate.`;

            const skillsManifest = await this.getSkillsManifest(agent.name);
            const toolsInstruction = agent.allowedTools
                ? `\n\n### Allowed Tools\nYou are restricted to using only the following tools: ${agent.allowedTools.join(', ')}. Do not attempt to use any other tools.`
                : '';

            const systemPrompt = `${baseSystemPrompt}${skillsManifest}${toolsInstruction}\n\nSolve the following task carefully.`;

            await piSession.sendPrompt(`${systemPrompt}\n\nTask: ${task}`);

            this.telemetry.recordEvent(span, 'session_created', { sessionId: piSession.id });
            this.telemetry.endSpan(span);

            return piSession;
        } catch (error: unknown) {
            if (piSession) {
                try {
                    await piSession.dispose();
                } catch {
                    // Preserve the original failure.
                }
            }
            const message = error instanceof Error ? error.message : String(error);
            this.telemetry.recordEvent(span, 'error', { message });
            this.telemetry.endSpan(span);
            throw new TransientExecutionError(
                `Failed to create session for sub-agent ${agent.name}: ${message}`,
                error as Error,
            );
        }
    }

    private async getSkillsManifest(agentName: string): Promise<string> {
        const skillsDir = join(this.cwd, '.pi', 'subagents', agentName, 'skills');
        try {
            const entries = await readdir(skillsDir, { withFileTypes: true });
            const skills: string[] = [];

            for (const entry of entries) {
                if (entry.isDirectory()) {
                    const skillPath = join(skillsDir, entry.name, 'SKILL.md');
                    try {
                        const content = await readFile(skillPath, 'utf-8');
                        const description = content.split('\n')[0].replace(/^#\s+/, '').trim();
                        skills.push(
                            `<skill>
    <name>${entry.name}</name>
    <description>${description}</description>
    <location>${skillPath}</location>
  </skill>`,
                        );
                    } catch {
                        // SKILL.md not found in this directory, skip
                    }
                }
            }

            if (skills.length === 0) return '';

            return `\n\n<skills>
The following skills provide specialized instructions for specific tasks.
Use the read tool to load a skill's file when the task matches its description.
Resolve relative paths against the skill's directory (parent of SKILL.md). Use absolute paths in tool calls.

<available_skills>
${skills.join('\n')}
</available_skills>
</skills>`;
        } catch {
            return '';
        }
    }
}
