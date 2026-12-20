# AGENTS.md — @pi-extensions/identity

Package-local working rules. The root [`AGENTS.md`](../../AGENTS.md) also applies.

## What this package is

The identity/permission contract plus a single in-memory implementation. It has no dependencies and must never gain one — `@pi-extensions/tools` and `@pi-extensions/subagents` both build on it.

## Layout

```text
src/
  domain/types.ts                          Identity, IdentityManager
  infrastructure/DefaultIdentityManager.ts DefaultIdentityManager + role table
  index.ts
tests/identity.test.ts
```

## Commands

```bash
npm run build -w @pi-extensions/identity
npx vitest run packages/identity
```

## Rules for changing this package

- **Adding a member to `IdentityManager` is a breaking change** for `@pi-extensions/tools` and `@pi-extensions/subagents`. Prefer optional members or a new interface.
- **Preserve the throw/no-op asymmetry.** `assignRole` throws on an unknown identity; `removeRole` is silent. This is intentional and tested — do not "make them consistent".
- **Keep `registerIdentity` copying defensively.** `{ ...identity, roles: [...roles], attributes: { ...attributes } }` prevents aliasing bugs where a caller's array mutation silently changes authorization.
- **Do not add persistence, crypto, or a database driver.** Host integration supplies identity; this package only evaluates it.
- **Do not let `domain/` import anything.** `domain/types.ts` is pure types.

## Known gaps worth respecting

The role table (`admin` / `user` / `guest`) is a private field. If you need configurable mappings, add an optional constructor parameter defaulting to the current table rather than editing the literal in place — tests and downstream behaviour depend on those three roles existing.

## Testing

`tests/identity.test.ts` covers role assignment, permission inheritance, the `'*'` wildcard, and unknown-identity handling. Any change to the permission lookup must keep the wildcard case covered.
