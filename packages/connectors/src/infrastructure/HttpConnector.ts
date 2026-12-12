import { BaseConnector } from '../domain/types.js';

/**
 * A sample connector for making HTTP requests to external APIs.
 */
export class HttpConnector implements BaseConnector {
  readonly connectorId = 'http-connector';

  async connect(): Promise<void> {
    console.log(`Connecting to HTTP service...`);
  }

  async disconnect(): Promise<void> {
    console.log(`Disconnecting from HTTP service...`);
  }

  async checkHealth(): Promise<boolean> {
    return true;
  }

  async execute(method: string, options: { url: string, body?: any, headers?: Record<string, string> }): Promise<any> {
    const response = await fetch(options.url, {
      method: method.toUpperCase(),
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    if (!response.ok) {
      throw new Error(`HTTP request failed with status ${response.status}`);
    }

    return response.json();
  }
}
