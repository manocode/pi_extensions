import type { BaseConnector } from '../domain/types.js';

export interface HttpRequestOptions {
    url: string;
    body?: unknown;
    headers?: Record<string, string>;
    timeoutMs?: number;
    signal?: AbortSignal;
}

/**
 * Reference HTTP connector that demonstrates timeout, abort, and content-type handling.
 */
export class SampleHttpConnector implements BaseConnector {
    readonly connectorId = 'http-connector';

    constructor(private readonly log?: (message: string) => void) {}

    async connect(): Promise<void> {
        this.log?.('HTTP connector ready.');
    }

    async disconnect(): Promise<void> {
        this.log?.('HTTP connector disconnected.');
    }

    async checkHealth(): Promise<boolean> {
        return true;
    }

    async execute(method: string, options: HttpRequestOptions): Promise<unknown> {
        const timeoutMs = options.timeoutMs ?? 30_000;
        const signal = options.signal ?? AbortSignal.timeout(timeoutMs);
        const response = await fetch(options.url, {
            method: method.toUpperCase(),
            headers: {
                'Content-Type': 'application/json',
                ...options.headers,
            },
            body: options.body === undefined ? undefined : JSON.stringify(options.body),
            signal,
        });

        if (!response.ok) {
            const body = typeof response.text === 'function' ? await response.text() : '';
            const detail = body ? `: ${body.slice(0, 200)}` : '';
            throw new Error(`HTTP request failed with status ${response.status}${detail}`);
        }

        const contentType = response.headers?.get?.('content-type') ?? '';
        if (contentType.includes('application/json') || typeof response.text !== 'function') {
            return response.json();
        }

        return response.text();
    }
}
