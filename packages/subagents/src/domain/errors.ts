/**
 * Base class for all domain-specific errors in the SubAgent system.
 */
export class SubAgentDomainError extends Error {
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
 * Exception thrown when the maximum number of concurrent sessions is reached.
 */
export class SubAgentQuotaError extends SubAgentDomainError {
    constructor(limit: number) {
        super(`Sub-agent quota exceeded. Maximum of ${limit} concurrent sessions allowed.`);
    }
}

/**
 * Exception thrown when a sub-agent session times out.
 */
export class SubAgentTimeoutError extends SubAgentDomainError {
    constructor(timeoutMs: number) {
        super(`Sub-agent session timed out after ${timeoutMs}ms.`);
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
