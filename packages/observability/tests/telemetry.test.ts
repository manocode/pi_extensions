import { describe, expect, it, vi } from 'vitest';
import type { TelemetrySink } from '../src/domain/types.js';
import { DefaultTelemetryClient } from '../src/infrastructure/DefaultTelemetryClient.js';

describe('DefaultTelemetryClient', () => {
    it('records span lifecycle through the injected sink', () => {
        const sink: TelemetrySink = {
            onSpanStart: vi.fn(),
            onSpanEnd: vi.fn(),
            onEvent: vi.fn(),
            onLog: vi.fn(),
        };
        const client = new DefaultTelemetryClient(sink);

        const span = client.startSpan('test-span', { attributes: { key: 'value' } });
        expect(span.name).toBe('test-span');
        expect(span.attributes.key).toBe('value');
        expect(sink.onSpanStart).toHaveBeenCalledWith(span);

        client.endSpan(span);
        expect(span.endTime).toBeGreaterThanOrEqual(span.startTime);
        expect(sink.onSpanEnd).toHaveBeenCalledWith(span, expect.any(Number));

        client.recordEvent(span, 'event', { detail: 1 });
        expect(sink.onEvent).toHaveBeenCalledWith(span, 'event', { detail: 1 });

        client.log('message', { info: 'detail' });
        expect(sink.onLog).toHaveBeenCalledWith('message', { info: 'detail' });
    });

    it('is a no-op by default and does not write to the console', () => {
        const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
        const client = new DefaultTelemetryClient();

        const span = client.startSpan('quiet-span');
        client.recordEvent(span, 'event');
        client.log('message');
        client.endSpan(span);

        expect(consoleSpy).not.toHaveBeenCalled();
        consoleSpy.mockRestore();
    });

    it('does not overwrite an existing end time', () => {
        const client = new DefaultTelemetryClient();
        const span = client.startSpan('test-span');
        span.endTime = span.startTime + 1;
        client.endSpan(span);
        expect(span.endTime).toBe(span.startTime + 1);
    });
});
