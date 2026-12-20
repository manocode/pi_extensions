# @pi-extensions/observability

Telemetry primitives for the pi-extensions monorepo: a `TelemetryClient` that owns span lifecycle, and pluggable sinks that decide where spans actually go.

This package has no dependencies — internal or external — which makes it the base of the dependency graph. Services elsewhere in the monorepo accept an optional `TelemetryClient` and stay silent when it is absent.

## Install

Workspace-local only:

```bash
npm install @pi-extensions/observability -w @pi-extensions/<consumer>
```

## Usage

```ts
import { ConsoleTelemetrySink, DefaultTelemetryClient } from '@pi-extensions/observability';

const telemetry = new DefaultTelemetryClient(new ConsoleTelemetrySink());

const span = telemetry.startSpan('memory:save:semantic', { attributes: { name: 'design-notes' } });
try {
    telemetry.recordEvent(span, 'written', { bytes: 512 });
    telemetry.log('saved');
} finally {
    telemetry.endSpan(span); // sets endTime and reports duration once
}
```

Nested work can be correlated by passing a parent:

```ts
const child = telemetry.startSpan('workflow:step:design', { parentSpanId: span.id });
```

## API

### `TelemetryClient`

| Member | Behaviour |
| --- | --- |
| `startSpan(name, options?)` | Allocates a span with a `randomUUID` id and `Date.now()` start time. Pass `attributes` and/or `parentSpanId`. |
| `endSpan(span)` | Stamps `endTime` once and emits `onSpanEnd` with the duration. Calling it twice is a no-op. |
| `recordEvent(span, eventName, attributes?)` | Forwards to `onEvent`. |
| `log(message, attributes?)` | Forwards to `onLog`. |

### `Span`

`{ id, name, startTime, endTime?, attributes, parentSpanId? }` — `endTime` is mutated in place by `endSpan`, which is the only mutation in the package.

### Sinks

| Sink | Behaviour |
| --- | --- |
| `NoopTelemetrySink` | Discards everything. The default, so a client with no sink is cheap and silent. |
| `ConsoleTelemetrySink` | `console.log`s every span start/end, event, and log line. For local debugging only. |

Implement `TelemetrySink` to ship spans to an exporter; all methods are optional except that at least the ones you care about must be present.

## Design notes

- **Sink, not client, is the extension point.** Callers depend on `TelemetryClient`; transports are swapped by construction. Nothing in this package imports a transport SDK.
- **Idempotent `endSpan`.** Guards against double-reporting when cleanup paths and happy paths both close a span.
- **No payload capture by policy.** The contract encourages attributes to carry lengths and identifiers rather than raw task text; consumers such as `@pi-extensions/memory` and `@pi-extensions/subagents` follow this.

## Tests

```bash
npx vitest run packages/observability
```

3 tests in `tests/telemetry.test.ts` covering span lifecycle, sink dispatch, and no-op behaviour.

## Related

- Consumers: `@pi-extensions/memory`, `@pi-extensions/subagents`, `@pi-extensions/workflows`, `@pi-extensions/graphs`.

## License

MIT.
