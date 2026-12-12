import { describe, it, expect, vi } from 'vitest';
import { DefaultConnectorRegistry } from '../src/infrastructure/DefaultConnectorRegistry.js';
import { HttpConnector } from '../src/infrastructure/HttpConnector.js';
describe('Connector System', () => {
    it('should register and retrieve connectors', () => {
        const registry = new DefaultConnectorRegistry();
        const connector = new HttpConnector();
        registry.register(connector);
        expect(registry.getConnector('http-connector')).toBe(connector);
        expect(registry.listConnectors()).toContain(connector);
    });
    it('should execute HTTP requests via HttpConnector', async () => {
        const connector = new HttpConnector();
        const mockResponse = { data: 'success' };
        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => mockResponse,
        });
        const result = await connector.execute('get', { url: 'https://api.example.com' });
        expect(result).toEqual(mockResponse);
        expect(global.fetch).toHaveBeenCalledWith('https://api.example.com', expect.any(Object));
    });
    it('should throw error for failed HTTP requests', async () => {
        const connector = new HttpConnector();
        global.fetch = vi.fn().mockResolvedValue({
            ok: false,
            status: 404,
        });
        await expect(connector.execute('get', { url: 'https://api.example.com' })).rejects.toThrow('HTTP request failed with status 404');
    });
});
//# sourceMappingURL=connector.test.js.map