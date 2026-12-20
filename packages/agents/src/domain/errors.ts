/**
 * Base class for all domain-specific errors in the Agent system.
 */
export class AgentDomainError extends Error {
    constructor(
        message: string,
        public readonly cause?: unknown,
    ) {
        super(message);
        this.name = this.constructor.name;
        Object.setPrototypeOf(this, new.target.prototype);
    }
}

/**
 * Exception thrown when a requested agent cannot be found.
 */
export class AgentNotFoundException extends AgentDomainError {
    constructor(agentId: string) {
        super(`Agent with ID '${agentId}' not found.`);
    }
}

/**
 * Exception thrown when an active session for an agent cannot be found.
 */
export class AgentSessionNotFoundException extends AgentDomainError {
    constructor(sessionId: string) {
        super(`No active agent session found with ID '${sessionId}'.`);
    }
}

/**
 * Exception thrown when the maximum number of concurrent sessions is reached.
 */
export class AgentQuotaError extends AgentDomainError {
    constructor(limit: number) {
        super(`Agent quota exceeded. Maximum of ${limit} concurrent sessions allowed.`);
    }
}

/**
 * Exception thrown when an agent session times out.
 */
export class AgentTimeoutError extends AgentDomainError {
    constructor(timeoutMs: number) {
        super(`Agent session timed out after ${timeoutMs}ms.`);
    }
}

/**
 * Exception thrown when an agent execution fails due to a recoverable error.
 */
export class TransientExecutionError extends AgentDomainError {
    constructor(message: string, cause?: unknown) {
        super(message, cause);
    }
}

/**
 * Exception thrown when there is an invalid configuration for an agent.
 */
export class AgentConfigurationException extends AgentDomainError {
    constructor(message: string, cause?: unknown) {
        super(message, cause);
    }
}
