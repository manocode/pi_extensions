/**
 * Defines the core telemetry types for tracking agent operations.
 */
export interface Span {
  readonly traceId: string;
  readonly spanId: string;
  readonly parentSpanId?: string;
  readonly name: string;
  readonly startTime: Date;
  startTimeEnd?: Date;
  readonly attributes: Record<string, any>;
}

export interface TelemetryClient {
  /**
   * Starts a new span for tracking an operation.
   */
  startSpan(name: string, options?: { attributes?: Record<string, any>, parentSpanId?: string }): Span;
  /**
   * Ends a span and records its completion.
   */
  endSpan(span: Span): void;
  /**
   * Records an event within a span.
   */
  recordEvent(span: Span, eventName: string, attributes?: Record<string, any>): void;
}
