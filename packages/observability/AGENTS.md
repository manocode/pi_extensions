# AGENTS.md — @pi-extensions/observability

Package-local working rules. The root [`AGENTS.md`](../../AGENTS.md) also applies.

## What this package is

The telemetry contract and its two reference sinks. It is the root of the dependency graph: **it must never gain a dependency on another workspace package**, and it currently has no external dependencies either.

## Layout

```text
src/
  domain/types.ts                        TelemetryAttributes, Span, SpanOptions, TelemetrySink, TelemetryClient
  infrastructure/DefaultTelemetryClient.ts   DefaultTelemetryClient, NoopTelemetrySink, ConsoleTelemetrySink
  index.ts                               re-exports both
tests/telemetry.test.ts
```

## Commands

```bash
npm run build -w @pi-extensions/observability
npx vitest run packages/observability
```

## Rules for changing this package

- **Adding a member to `TelemetryClient` is a breaking change for four downstream packages.** Prefer a new optional sink hook over a new client method.
- **Keep every `TelemetrySink` method optional.** `NoopTelemetrySink` is an empty class on purpose; requiring a method would force it to grow boilerplate.
- **`endSpan` must stay idempotent.** Callers in `finally` blocks rely on it, and double-closing must not emit twice.
- **Do not add payload capture.** Attributes carry lengths, ids, and counts. If you need content, that is a logging concern, not telemetry — and it would leak task text into sinks.
- **Do not import Node built-ins beyond `node:crypto`.** Spans are serializable plain objects; a sink may ship them anywhere.
- **`ConsoleTelemetrySink` is a debugging aid.** Do not make it the default, and do not add formatting, colours, or levels to it — those belong to a real transport.

## Testing

`tests/telemetry.test.ts` covers lifecycle and sink dispatch. If you add a sink, add a test asserting the exact sequence of hook calls it receives.
