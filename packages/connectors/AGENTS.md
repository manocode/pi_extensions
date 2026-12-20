# AGENTS.md — @pi-extensions/connectors

Package-local working rules. The root [`AGENTS.md`](../../AGENTS.md) also applies.

## What this package is

The connector contract, registry, and one HTTP reference implementation. It has **no consumers yet** — no extension entrypoint registers a connector. Changes here affect nobody at runtime, which means there is no integration safety net beyond its own tests.

## Layout

```text
src/
  domain/types.ts                              BaseConnector (abstract class), ConnectorRegistry
  infrastructure/DefaultConnectorRegistry.ts   DefaultConnectorRegistry
  infrastructure/sample-http-connector.ts       SampleHttpConnector, HttpRequestOptions
  index.ts
tests/connector.test.ts
```

## Commands

```bash
npm run build -w @pi-extensions/connectors
npx vitest run packages/connectors
```

## Rules for changing this package

- **`BaseConnector` is an abstract class and a published contract.** Adding an abstract member breaks every subclass and forces `SampleHttpConnector` to implement it. Prefer an optional method or a separate interface.
- **Do not add `execute` to the base class.** Different transports need different signatures; putting a generic one on the base forces every connector into an untyped shape.
- **Keep `connectorId` immutable and stable.** The registry keys on it, and `'http-connector'` is asserted in tests.
- **Keep the error-message truncation in `execute`.** `body.slice(0, 200)` exists so a 50 MB HTML error page does not end up in a tool result or a log. Do not "improve" it into full-body inclusion.
- **Do not import Node built-ins for I/O.** This class uses `fetch` deliberately so it works in any runtime the host supports.
- **`DefaultConnectorRegistry` stays a plain `Map`.** No lifecycle management, no auto-connect. If you need connection tracking, add it as a separate concern.

## Testing

`tests/connector.test.ts` stubs `global.fetch` with `vi.fn()` and covers JSON, plain-text, and failure responses. Any new branch in `execute` needs a stubbed response covering it — including the "no `text()` on the response object" path, which exists specifically for hostile test doubles.
