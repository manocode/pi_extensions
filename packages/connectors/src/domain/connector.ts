/**
 * Provides a base interface for external system connectors.
 */
export abstract class BaseConnector {
  abstract readonly id: string;
  abstract readonly type: string;
  
  /**
   * Connects to the external system.
   */
  abstract connect(): Promise<void>;
  /**
   * Disconnects from the external system.
   */
  abstract disconnect(): Promise<void>;
}

/**
 * Defines the interface for managing external system connectors.
 */
export interface ConnectorRegistry {
  registerConnector(connector: BaseConnector): void;
  getConnector(id: string): BaseConnector | undefined;
  listConnectors(): BaseConnector[];
}
