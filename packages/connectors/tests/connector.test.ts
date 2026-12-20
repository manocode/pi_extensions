import { describe, expect, it, vi } from 'vitest';
import { DefaultConnectorRegistry } from '../src/infrastructure/DefaultConnectorRegistry.js';
import { SampleHttpConnector } from '../src/infrastructure/sample-http-connector.js';

describe('Connector System', () => {
    it('should register and retrieve connectors', () => {
        const registry = new DefaultConnectorRegistry();
        const connector = new SampleHttpConnector();

        registry.register(connector);
        expect(registry.getConnector('http-connector')).toBe(connector);
        expect(registry.listConnectors()).toContain(connector);
    });

    it('should execute HTTP requests via SampleHttpConnector', async () => {
        const connector = new SampleHttpConnector();

        const mockResponse = { data: 'success' };
        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => mockResponse,
        });

        const result = await connector.execute('get', { url: 'https://api.example.com' });
        expect(result).toEqual(mockResponse);
        expect(global.fetch).toHaveBeenCalledWith('https://api.example.com', expect.any(Object));
    });

    it('returns text for non-JSON responses', async () => {
        const connector = new SampleHttpConnector();

        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            headers: { get: () => 'text/plain' },
            text: async () => 'plain text',
        });

        await expect(connector.execute('get', { url: 'https://api.example.com' })).resolves.toBe('plain text');
    });

    it('should throw error for failed HTTP requests', async () => {
        const connector = new SampleHttpConnector();

        global.fetch = vi.fn().mockResolvedValue({
            ok: false,
            status: 404,
        });

        await expect(connector.execute('get', { url: 'https://api.example.com' })).rejects.toThrow(
            'HTTP request failed with status 404',
        );
    });
});
