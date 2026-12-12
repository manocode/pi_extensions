import { BaseConnector, ConnectorRegistry } from '../domain/connector.js';

/**
 * Manages a collection of registered external system connectors.
 */
export class DefaultConnectorRegistry implements ConnectorRegistry {
  private connectors = new Map<string, BaseConnector>();

  registerConnector(connector: BaseConnector): void {
    this.connectors.set(connector.id, connector);
  }

  getConnector(id: string): BaseConnector | undefined {
    return this.connectors.get(id);
  }

  listConnectors(): BaseConnector[] {
    return Array.from(this.connectors.values());
  }
}
