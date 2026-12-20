import type { BaseConnector, ConnectorRegistry } from '../domain/types.js';

/**
 * Provides a basic in-memory implementation of a connector registry.
 */
export class DefaultConnectorRegistry implements ConnectorRegistry {
    private connectors = new Map<string, BaseConnector>();

    register(connector: BaseConnector): void {
        this.connectors.set(connector.connectorId, connector);
    }

    getConnector(id: string): BaseConnector | undefined {
        return this.connectors.get(id);
    }

    listConnectors(): BaseConnector[] {
        return Array.from(this.connectors.values());
    }
}
