# AGENTS.md — @pi-extensions/graphs

Package-local working rules. The root [`AGENTS.md`](../../AGENTS.md) also applies.

## What this package is

The top of the dependency graph: a YAML graph loader, an execution engine that walks nodes, and the Pi extension surface. It imports from `@pi-extensions/{observability,planning,agents,workflows}` and **must never be imported by any of them**.

It is also the package with the least committed evidence of use — `.pi/graphs/` does not exist in this repository, so no `/graph:*` commands are registered here and there is no example graph to copy. Tests are the only specification of expected behaviour.

## Layout

```text
src/
  domain/types.ts                NodeId, NodeType, node configs, GraphDefinition, GraphEdge,
                                 GraphContext, GraphExecutionResult, GraphUi
  application/graph-loader.ts    GraphLoader (load + validate)
  application/graph-engine.ts    GraphEngine (traversal, edge selection, conditions, interpolation)
  index.ts                       extension entrypoint; re-exports GraphEngine, GraphLoader, and all domain types
tests/
  graph-loader.test.ts
  graph-engine.test.ts
```

## Commands

```bash
npm run build -w @pi-extensions/graphs
npx vitest run packages/graphs
```

## Invariants — do not regress these

1. **`MAX_ITERATIONS = 50`.** This is the only protection against a cyclic graph. Do not raise it without a stated reason, and do not remove it in favour of static cycle detection without adding that detection first.
2. **A graph must have a reachable `output` node.** `GraphLoader.validate` computes reachability with a BFS from `initialNode` and rejects otherwise. This is what guarantees `execute` terminates with a result.
3. **Every node id and edge endpoint is validated.** Duplicate ids, unknown node references, and unknown node types are rejected at load, so `GraphEngine` may assume a well-formed graph. New validation belongs in the loader, not the engine.
4. **Ambiguous branching is an error.** More than one unconditional outgoing edge throws with instructions to add `conditionValue`. A conditioned node with no matching edge and no unconditional fallback also throws. Both messages are asserted in tests.
5. **Edge matching uses strict equality against `conditionValue`.** `boolean`, `string`, and `number` are supported. Do not coerce `'true'` to `true` — YAML already gives you a boolean.
6. **Names are validated before the filesystem.** `assertResourceName(graphName, 'graph')` then `resolveWithin(graphDir, graphName, 'GRAPH.yaml')` for each `GraphLoader` directory, highest precedence first. The constructor takes the graph directories themselves (`layout.dirs('graphs')`), not a project root.
7. **The shared `AgentService` is disposed on `session_shutdown`.** The extension creates one service per session; leaking it leaks session slots and prune timers.

## Expression evaluation — read before touching

`evaluateExpression` tries, in order: literal `true`/`false`, a single `nodeId == value` / `nodeId != value` comparison, then a substring test across all string outputs.

- **Do not add an `eval`, `Function`, or `vm` path.** The package is a Pi extension running with the user's filesystem access.
- **Do not extend the comparison regex into a general expression language** without a design decision. The substring fallback exists for backward compatibility; a richer language would need a real parser and the ambiguity rules rethought.
- The comparison operand may be double-quoted, single-quoted, or bare. All three are tested; keep them working.

## Interpolation

`{{input}}` and `{{outputs.<nodeId>}}`. Unlike workflows, unknown node ids interpolate to `''` rather than throwing — **this asymmetry is intentional**, so do not "harmonise" it without checking both packages' tests and READMEs. Graph authors use `{{outputs.x}}`, not `{{x}}`; there is no step-id shorthand here.

## Gotchas

- **`GraphLoader` is synchronous** (`existsSync`, `readFileSync`) while `WorkflowEngine.loadWorkflow` is async. Mixed style is pre-existing; if you convert one, convert both, because `GraphEngine.execute` is already async and the change is otherwise invisible.
- **Command registration is a load-time snapshot** of every layout graph directory's names. `graph_run` loads by name on every call, so it is unaffected.
- **`graph_run` swallows errors into tool content** (`Error: <message>` with empty `details`) rather than throwing. `/graph:<name>` reports through `ui.notify(..., 'error')`. Keep both paths returning something readable — these are the only user-facing error surfaces.
- **The `workflow` node type delegates to `WorkflowEngine`**, so a broken workflow surfaces as a graph execution error with the workflow's message. Do not wrap it in a second error layer.
- **`index.ts` re-exports domain types** (`export * from './domain/types.js'`), unlike `@pi-extensions/workflows`. That is the established surface; keep it.

## Testing

Vitest, importing from `../src/...`. `graph-loader.test.ts` asserts each rejection path — extend it whenever you add a validation rule. `graph-engine.test.ts` covers traversal, edge selection, condition forms, and interpolation using stub agent/workflow collaborators rather than the real ones.

Because there is no example graph in the repository, **a test is the only place a valid graph shape is written down.** If you add a feature that changes `GRAPH.yaml` shape, add a fixture graph in the tests and keep the README example in sync.
