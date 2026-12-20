export type TelemetryAttributes = Record<string, unknown>;

export interface Span {
    readonly id: string;
    readonly name: string;
    readonly startTime: number;
    endTime?: number;
    readonly attributes: TelemetryAttributes;
    readonly parentSpanId?: string;
}

export interface SpanOptions {
    attributes?: TelemetryAttributes;
    parentSpanId?: string;
}

/**
 * Receives telemetry lifecycle events so transports can be swapped without changing callers.
 */
export interface TelemetrySink {
    onSpanStart?(span: Span): void;
    onSpanEnd?(span: Span, durationMs: number): void;
    onEvent?(span: Span, eventName: string, attributes?: TelemetryAttributes): void;
    onLog?(message: string, attributes?: TelemetryAttributes): void;
}

/**
 * Provides a standardized interface for recording telemetry data.
 */
export interface TelemetryClient {
    startSpan(name: string, options?: SpanOptions): Span;
    endSpan(span: Span): void;
    recordEvent(span: Span, eventName: string, attributes?: TelemetryAttributes): void;
    log(message: string, attributes?: TelemetryAttributes): void;
}
