# @pi-extensions/connectors

The `BaseConnector` contract, an in-memory registry, and a reference HTTP connector with timeout, abort, and content-type handling.

No external dependencies and no Pi integration — this is a standalone library that is **not** wired into any of the four extension entrypoints.

## Install

Workspace-local only:

```bash
npm install @pi-extensions/connectors -w @pi-extensions/<consumer>
```

## Usage

```ts
import { DefaultConnectorRegistry, SampleHttpConnector } from '@pi-extensions/connectors';

const registry = new DefaultConnectorRegistry();
const http = new SampleHttpConnector((message) => console.log(message));

registry.register(http);
await http.connect();

const json = await http.execute('post', {
    url: 'https://api.example.com/items',
    body: { name: 'widget' },
    headers: { Authorization: 'Bearer …' },
    timeoutMs: 5_000,
});

registry.getConnector('http-connector');   // the instance
registry.listConnectors();                 // [http]

await http.disconnect();
```

## API

### `BaseConnector`

An abstract class, not an interface:

```ts
abstract class BaseConnector {
    abstract readonly connectorId: string;
    abstract connect(): Promise<void>;
    abstract disconnect(): Promise<void>;
    abstract checkHealth(): Promise<boolean>;
}
```

Subclass it; the four members are the whole contract. There is no generic `execute` on the base class — `SampleHttpConnector` adds `execute(method, options)` itself.

### `ConnectorRegistry` / `DefaultConnectorRegistry`

| Member | Behaviour |
| --- | --- |
| `register(connector)` | Inserts by `connector.connectorId`, replacing any existing connector with that id. |
| `getConnector(id)` | Returns the connector or `undefined`. |
| `listConnectors()` | Returns a fresh array of registered connectors. |

There is no `unregister`. Removing a connector means constructing a new registry or waiting for the replacement path.

### `SampleHttpConnector`

| Member | Behaviour |
| --- | --- |
| `connectorId` | Always `'http-connector'`. |
| `connect()` / `disconnect()` | Call the optional logger. No network activity. |
| `checkHealth()` | Always `true`. |
| `execute(method, options)` | `fetch` with `Content-Type: application/json` by default, JSON-encoded `body`, and a 30 s timeout unless `timeoutMs` or `signal` is supplied. |

Responses:

- Non-2xx → throws `HTTP request failed with status <status>` with the first 200 characters of the body appended when present.
- `content-type` containing `application/json`, or a response object with no `text()` (as in test doubles) → `response.json()`.
- Otherwise → `response.text()`.

`HttpRequestOptions` is `{ url, body?, headers?, timeoutMs?, signal? }`. An explicit `signal` wins over `timeoutMs`.

## Design notes

- **Abstract class, not interface.** `BaseConnector` is a class so implementations can share nothing but still be nominally distinguishable from plain objects; the trade-off is that a connector cannot extend anything else.
- **The registry owns identity, not lifecycle.** `register` does not call `connect()`, and nothing in this package tracks connection state.
- **`SampleHttpConnector` is a reference implementation.** It exists to demonstrate timeout, abort, error-message truncation, and content-type branching. Treat its behaviour as a template, not a production HTTP client — no retries, no backoff, no redirect policy, no response-size limit.

## Tests

```bash
npx vitest run packages/connectors
```

4 tests in `tests/connector.test.ts`, using `vitest` `vi.fn()` to stub `global.fetch` — including the non-JSON and failure branches.

## Known gaps

- No connector is registered by any extension; the package is unused at runtime today.
- `fetch` failures that reject (DNS, TLS, abort) surface as whatever `fetch` throws — they are not wrapped.
- `checkHealth` on the sample connector asserts nothing about the target.

## License

MIT.
