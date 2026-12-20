# @pi-extensions/identity

In-memory identities, roles, and permission checks for pi-extensions.

The package answers one question: *may this identity do this thing?* It defines the `Identity` / `IdentityManager` contract and ships `DefaultIdentityManager`, a role-based implementation backed by two maps. There is no persistence and no external dependency.

## Install

Workspace-local only:

```bash
npm install @pi-extensions/identity -w @pi-extensions/<consumer>
```

## Usage

```ts
import { DefaultIdentityManager } from '@pi-extensions/identity';

const identity = new DefaultIdentityManager();

identity.registerIdentity({
    id: 'host-agent',
    name: 'Host Agent',
    roles: ['user'],
    attributes: { session: 'local' },
});

identity.hasRole('host-agent', 'user');                       // true
identity.hasPermission('host-agent', 'tool:execute');        // true, via the `user` role
identity.authorize('host-agent', 'workflow:run');            // true
identity.authorize('host-agent', 'admin:everything');         // false

identity.assignRole('host-agent', 'admin');
identity.hasPermission('host-agent', 'anything');            // true, admin holds '*'

identity.removeRole('host-agent', 'admin');
identity.hasPermission('host-agent', 'anything');            // false
```

## API

### `Identity`

```ts
interface Identity {
    readonly id: string;
    readonly name: string;
    readonly roles: string[];
    readonly attributes: Record<string, unknown>;
}
```

`registerIdentity` stores a defensive copy: later mutation of the caller's `roles` array or `attributes` object does not affect the stored identity.

### `IdentityManager`

| Member | Behaviour |
| --- | --- |
| `registerIdentity(identity)` | Inserts or replaces by `id`. Copies `roles` and `attributes`. |
| `getIdentity(id)` | Returns the stored identity, or `undefined`. |
| `hasRole(id, role)` | `true` when the identity exists and holds the role. |
| `hasPermission(id, permission)` | `true` when any held role grants the permission, or holds `'*'`. Unknown identity is `false`. |
| `authorize(id, permission)` | Alias of `hasPermission`; the name used at call sites where the answer gates an action. |
| `assignRole(id, role)` | Adds a role if missing. **Throws** when the identity is not registered. |
| `removeRole(id, role)` | Removes a role if present. Silent when the identity or role is missing. |

### Default role table

`DefaultIdentityManager` seeds this mapping, and it is a private field — not injectable at construction:

| Role | Permissions |
| --- | --- |
| `admin` | `*` |
| `user` | `tool:execute`, `workflow:run` |
| `guest` | `workflow:run` |

## Design notes

- **Roles grant permissions; identities hold roles.** Call sites check permissions, never role names, except in `DefaultToolRegistry`, which does an inline role-name check (see `@pi-extensions/tools`) — that duplication is a known simplification.
- **`assignRole` throws, `removeRole` does not.** Assigning to an unknown identity is a programming error; removing a role that is already absent is a no-op cleanup. Keep this asymmetry.
- **No persistence on purpose.** Mapping a real user or session to an identity is host-specific. Pass an `IdentityManager` and an `identityId` into `createSubAgentService` from the host integration.

## Tests

```bash
npx vitest run packages/identity
```

6 tests in `tests/identity.test.ts`.

## Known gaps

- Role/permission mappings are hard-coded in the constructor and cannot be supplied externally.
- Identities are lost on process exit.
- `getIdentity` returns the live stored object, so a caller can mutate `roles` in place and bypass `assignRole`'s guard. Prefer `assignRole` / `removeRole`.

## License

MIT.
