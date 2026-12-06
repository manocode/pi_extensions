/**
 * Base class for all domain-specific errors in the SubAgent system.
 */
export class SubAgentDomainError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = this.constructor.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Exception thrown when a requested sub-agent cannot be found.
 */
export class SubAgentNotFoundException extends SubAgentDomainError {
  constructor(agentId: string) {
    super(`Sub-agent with ID '${agentId}' not found.`);
  }
}

/**
 * Exception thrown when an active session for a sub-agent cannot be found.
 */
export class SubAgentSessionNotFoundException extends SubAgentDomainError {
  constructor(sessionId: string) {
    super(`No active sub-agent session found with ID '${sessionId}'.`);
  }
}

/**
 * Exception thrown when a sub-agent execution fails due to a recoverable error.
 */
export class TransientExecutionError extends SubAgentDomainError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
  }
}

/**
 * Exception thrown when there is an invalid configuration for a sub-agent.
 */
export class SubAgentConfigurationException extends SubAgentDomainError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
  }
}
