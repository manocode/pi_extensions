import { randomUUID } from 'node:crypto';
import type { Span, SpanOptions, TelemetryAttributes, TelemetryClient, TelemetrySink } from '../domain/types.js';

/**
 * Default telemetry client that owns span lifecycle and forwards events to an injected sink.
 */
export class DefaultTelemetryClient implements TelemetryClient {
    constructor(private readonly sink: TelemetrySink = new NoopTelemetrySink()) {}

    startSpan(name: string, options?: SpanOptions): Span {
        const span: Span = {
            id: randomUUID(),
            name,
            startTime: Date.now(),
            attributes: options?.attributes ?? {},
            parentSpanId: options?.parentSpanId,
        };

        this.sink.onSpanStart?.(span);
        return span;
    }

    endSpan(span: Span): void {
        if (span.endTime !== undefined) return;
        span.endTime = Date.now();
        this.sink.onSpanEnd?.(span, span.endTime - span.startTime);
    }

    recordEvent(span: Span, eventName: string, attributes?: TelemetryAttributes): void {
        this.sink.onEvent?.(span, eventName, attributes);
    }

    log(message: string, attributes?: TelemetryAttributes): void {
        this.sink.onLog?.(message, attributes);
    }
}

/**
 * Telemetry sink that intentionally discards all records.
 */
export class NoopTelemetrySink implements TelemetrySink {}

/**
 * Telemetry sink that writes human-readable records to the console for local debugging.
 */
export class ConsoleTelemetrySink implements TelemetrySink {
    onSpanStart(span: Span): void {
        console.log(`[Telemetry] START span ${span.id}: ${span.name} (parent: ${span.parentSpanId ?? 'none'})`);
    }

    onSpanEnd(span: Span, durationMs: number): void {
        console.log(`[Telemetry] END span ${span.id}: ${span.name} (duration: ${durationMs}ms)`);
    }

    onEvent(span: Span, eventName: string, attributes?: TelemetryAttributes): void {
        console.log(`[Telemetry] EVENT span ${span.id}: ${eventName}`, attributes ? JSON.stringify(attributes) : '');
    }

    onLog(message: string, attributes?: TelemetryAttributes): void {
        console.log(`[Telemetry] LOG: ${message}`, attributes ? JSON.stringify(attributes) : '');
    }
}
