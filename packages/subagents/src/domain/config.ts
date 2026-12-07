/**
 * Configuration options for the SubAgentService.
 */
export interface SubAgentServiceConfig {
  /**
   * Current working directory for the sub-agent.
   */
  cwd?: string;
  /**
   * The model to be used by the sub-agent.
   */
  model?: string;
  /**
   * Specific model ID to be used by the sub-agent.
   */
  modelId?: string;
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
   * Maximum number of concurrent sub-agent sessions.
   * Default: 10.
   */
  maxConcurrentSessions?: number;
}

/**
 * Context provided by the Pi harness used to configure the SubAgentService.
 */
export interface SubAgentServiceContext {
  cwd?: string;
  model?: string | { id: string };
  modelId?: string;
  provider?: string;
  sessionTtl?: number;
  pruneInterval?: number;
}

/**
 * Default configuration for the SubAgentService.
 */
export const DEFAULT_SUB_AGENT_CONFIG: Required<SubAgentServiceConfig> = {
  cwd: process.cwd(),
  model: 'gpt-4o', // Example default, might be overridden
  modelId: '',
  sessionTtl: 30 * 60 * 1000,
  pruneInterval: 5 * 60 * 1000,
  maxConcurrentSessions: 10,
};
