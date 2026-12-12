import { Span, SpanOptions, TelemetryClient } from '../domain/types.js';
import { randomUUID } from 'node:crypto';

/**
 * Provides a default implementation of a telemetry client that logs spans and events to the console.
 */
export class DefaultTelemetryClient implements TelemetryClient {
  startSpan(name: string, options?: SpanOptions): Span {
    const span: Span = {
      id: randomUUID(),
      name,
      startTime: Date.now(),
      attributes: options?.attributes || {},
      parentSpanId: options?.parentSpanId,
    };

    console.log(`[Telemetry] START span ${span.id}: ${span.name} (parent: ${span.parentSpanId || 'none'})`);
    return span;
  }

  endSpan(span: Span): void {
    const endTime = Date.now();
    const duration = endTime - span.startTime;
    console.log(`[Telemetry] END span ${span.id}: ${span.name} (duration: ${duration}ms)`);
  }

  recordEvent(span: Span, eventName: string, attributes?: Record<string, any>): void {
    console.log(`[Telemetry] EVENT span ${span.id}: ${eventName}`, attributes ? JSON.stringify(attributes) : '');
  }

  log(message: string, attributes?: Record<string, any>): void {
    console.log(`[Telemetry] LOG: ${message}`, attributes ? JSON.stringify(attributes) : '');
  }
}
