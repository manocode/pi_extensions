import type { Identity, IdentityManager } from '../domain/types.js';

/**
 * Provides a default implementation of an identity manager with role-based access control.
 */
export class DefaultIdentityManager implements IdentityManager {
    private identities = new Map<string, Identity>();
    private rolePermissions: Record<string, string[]> = {
        admin: ['*'],
        user: ['tool:execute', 'workflow:run'],
        guest: ['workflow:run'],
    };

    registerIdentity(identity: Identity): void {
        this.identities.set(identity.id, {
            ...identity,
            roles: [...identity.roles],
            attributes: { ...identity.attributes },
        });
    }

    getIdentity(id: string): Identity | undefined {
        return this.identities.get(id);
    }

    hasRole(identityId: string, role: string): boolean {
        const identity = this.getIdentity(identityId);
        return identity ? identity.roles.includes(role) : false;
    }

    hasPermission(id: string, permission: string): boolean {
        const identity = this.getIdentity(id);
        if (!identity) return false;

        for (const role of identity.roles) {
            const permissions = this.rolePermissions[role] || [];
            if (permissions.includes('*') || permissions.includes(permission)) {
                return true;
            }
        }

        return false;
    }

    authorize(identityId: string, requiredPermission: string): boolean {
        return this.hasPermission(identityId, requiredPermission);
    }

    assignRole(id: string, role: string): void {
        const identity = this.identities.get(id);
        if (!identity) {
            throw new Error(`Identity '${id}' not found. Register the identity before assigning roles.`);
        }
        if (!identity.roles.includes(role)) {
            this.identities.set(id, { ...identity, roles: [...identity.roles, role] });
        }
    }

    removeRole(id: string, role: string): void {
        const identity = this.identities.get(id);
        if (identity) {
            this.identities.set(id, {
                ...identity,
                roles: identity.roles.filter((r) => r !== role),
            });
        }
    }
}
