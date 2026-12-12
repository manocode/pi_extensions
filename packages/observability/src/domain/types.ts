export interface Span {
  readonly id: string;
  readonly name: string;
  readonly startTime: number;
  endTime?: number;
  readonly attributes: Record<string, any>;
  readonly parentSpanId?: string;
}

export interface SpanOptions {
  attributes?: Record<string, any>;
  parentSpanId?: string;
}

/**
 * Provides a standardized interface for recording telemetry data.
 */
export interface TelemetryClient {
  startSpan(name: string, options?: SpanOptions): Span;
  endSpan(span: Span): void;
  recordEvent(span: Span, eventName: string, attributes?: Record<string, any>): void;
  log(message: string, attributes?: Record<string, any>): void;
}
