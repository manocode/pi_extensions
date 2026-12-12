import { TelemetryClient, Span } from '../domain/telemetry.js';
import { randomUUID } from 'node:crypto';

/**
 * Provides a basic telemetry implementation that logs spans to the console.
 */
export class ConsoleTelemetryClient implements TelemetryClient {
  startSpan(name: string, options: { attributes?: Record<string, any>, parentSpanId?: string } = {}): Span {
    const span: Span = {
      traceId: randomUUID(),
      spanId: randomUUID(),
      parentSpanId: options.parentSpanId,
      name,
      startTime: new Date(),
      attributes: options.attributes || {},
    };
    console.log(`[Telemetry] START span=${span.spanId} trace=${span.traceId} name="${name}" parent=${options.parentSpanId || 'none'} attributes=${JSON.stringify(span.attributes)}`);
    return span;
  }

  endSpan(span: Span): void {
    const duration = Date.now() - span.startTime.getTime();
    console.log(`[Telemetry] END span=${span.spanId} trace=${span.traceId} name="${span.name}" duration=${duration}ms`);
  }

  recordEvent(span: Span, eventName: string, attributes?: Record<string, any>): void {
    console.log(`[Telemetry] EVENT span=${span.spanId} trace=${span.traceId} event="${eventName}" attributes=${JSON.stringify(attributes || {})}`);
  }
}
