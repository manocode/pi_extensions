/**
 * Base contract for external service connectors.
 */
export abstract class BaseConnector {
    abstract readonly connectorId: string;
    abstract connect(): Promise<void>;
    abstract disconnect(): Promise<void>;
    abstract checkHealth(): Promise<boolean>;
}

/**
 * Manages the lifecycle and retrieval of external service connectors.
 */
export interface ConnectorRegistry {
    register(connector: BaseConnector): void;
    getConnector(id: string): BaseConnector | undefined;
    listConnectors(): BaseConnector[];
}
