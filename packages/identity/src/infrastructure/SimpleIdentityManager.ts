import { Identity, IdentityManager } from '../domain/types.js';

/**
 * A basic implementation of an identity manager with role-based access control.
 */
export class SimpleIdentityManager implements IdentityManager {
  private identities = new Map<string, Identity>();
  private rolePermissions: Record<string, string[]> = {
    'admin': ['*'],
    'user': ['tool:execute', 'workflow:run'],
    'guest': ['workflow:run'],
  };

  getIdentity(id: string): Identity | undefined {
    return this.identities.get(id);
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

  assignRole(id: string, role: string): void {
    const identity = this.identities.get(id) || { id, roles: [], attributes: {} };
    if (!identity.roles.includes(role)) {
      identity.roles.push(role);
      this.identities.set(id, identity);
    }
  }

  removeRole(id: string, role: string): void {
    const identity = this.identities.get(id);
    if (identity) {
      this.identities.set(id, {
        ...identity,
        roles: identity.roles.filter(r => r !== role)
      });
    }
  }
}
