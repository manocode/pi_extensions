import { BaseConnector } from '../domain/types.js';

/**
 * A sample connector for making HTTP requests to external APIs.
 */
export class HttpConnector implements BaseConnector {
  readonly id = 'http-connector';
  readonly type = 'http';

  async execute(action: string, params: { url: string, method?: string, body?: any }): Promise<any> {
    const response = await fetch(params.url, {
      method: params.method || 'GET',
      body: params.body ? JSON.stringify(params.body) : undefined,
      headers: { 'Content-Type': 'application/json' },
    });

    if (!response.ok) {
      throw new Error(`HTTP request failed with status ${response.status}`);
    }

    return response.json();
  }
}
