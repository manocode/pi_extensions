/**
 * Base contract for external service connectors.
 */
export interface BaseConnector {
  readonly id: string;
  readonly type: string;
  execute(action: string, params: any): Promise<any>;
}

/**
 * Manages the lifecycle and retrieval of external service connectors.
 */
export interface ConnectorRegistry {
  register(connector: BaseConnector): void;
  getConnector(id: string): BaseConnector | undefined;
  listConnectors(): BaseConnector[];
}
