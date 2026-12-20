import type { Api, Model } from '@earendil-works/pi-ai/compat';
import type { IdentityManager } from '@pi-extensions/identity';
import type { TelemetryClient } from '@pi-extensions/observability';
import type { ExtensionLayout } from '@pi-extensions/settings';
import type { ToolRegistry } from '@pi-extensions/tools';

/**
 * Configuration options for the AgentService.
 */
export interface AgentServiceConfig {
    /**
     * Current working directory for the agent.
     */
    cwd?: string;
    /**
     * Time-to-live for a session in milliseconds.
     * Default: 30 minutes (1800000 ms).
     */
    sessionTtl?: number;
    /**
     * Interval at which to prune expired sessions in milliseconds.
     * Default: 5 minutes (300000 ms).
     */
    pruneInterval?: number;
    /**
     * Maximum number of concurrent agent sessions for this service.
     * Default: 10.
     */
    maxConcurrentSessions?: number;
    /**
     * Maximum execution time for a single prompt in milliseconds.
     * Default: 10 minutes (600000 ms).
     */
    executionTimeoutMs?: number;
    /**
     * Identity used when a caller does not supply one explicitly.
     * Default: `host-agent`.
     */
    identityId?: string;
}

/**
 * Context provided by the Pi harness used to configure the AgentService.
 */
export interface AgentServiceContext {
    cwd?: string;
    model?: Model<Api>;
    modelId?: string;
    modelRegistry?: { getAll(): Model<Api>[] };
    tools?: ToolRegistry;
    identity?: IdentityManager;
    telemetry?: TelemetryClient;
    identityId?: string;
    sessionTtl?: number;
    pruneInterval?: number;
    executionTimeoutMs?: number;
    /**
     * Resolved storage layout. Defaults to reading `.pi/settings.json` for the project that owns `cwd`.
     */
    layout?: ExtensionLayout;
}

/**
 * Default configuration for the AgentService.
 */
export const DEFAULT_AGENT_CONFIG: Required<AgentServiceConfig> = {
    cwd: process.cwd(),
    sessionTtl: 30 * 60 * 1000,
    pruneInterval: 5 * 60 * 1000,
    maxConcurrentSessions: 10,
    executionTimeoutMs: 10 * 60 * 1000,
    identityId: 'host-agent',
};
