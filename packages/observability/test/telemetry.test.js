import { describe, it, expect, vi } from 'vitest';
import { ConsoleTelemetryClient } from '../src/infrastructure/ConsoleTelemetryClient.js';
describe('ConsoleTelemetryClient', () => {
    it('should start and end a span', () => {
        const client = new ConsoleTelemetryClient();
        const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => { });
        const span = client.startSpan('test-span', { attributes: { key: 'value' } });
        expect(span.name).toBe('test-span');
        expect(span.attributes.key).toBe('value');
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('START span'));
        client.endSpan(span);
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('END span'));
        consoleSpy.mockRestore();
    });
    it('should log messages', () => {
        const client = new ConsoleTelemetryClient();
        const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => { });
        client.log('test-message', { info: 'detail' });
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('LOG: test-message'), expect.stringContaining('detail'));
        consoleSpy.mockRestore();
    });
});
//# sourceMappingURL=telemetry.test.js.map