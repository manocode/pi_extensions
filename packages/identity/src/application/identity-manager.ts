import { Identity, IdentityManager } from '../domain/identity.js';

/**
 * Manages identities and provides role-based access control verification.
 */
export class DefaultIdentityManager implements IdentityManager {
  private identities = new Map<string, Identity>();

  registerIdentity(identity: Identity): void {
    this.identities.set(identity.id, identity);
  }

  getIdentity(id: string): Identity | undefined {
    return this.identities.get(id);
  }

  hasRole(identityId: string, role: string): boolean {
    const identity = this.identities.get(identityId);
    return identity ? identity.roles.includes(role) : false;
  }

  authorize(identityId: string, requiredRole: string): boolean {
    return this.hasRole(identityId, requiredRole);
  }
}
