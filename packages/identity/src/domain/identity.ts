/**
 * Represents an identity with roles and permissions.
 */
export interface Identity {
  readonly id: string;
  readonly name: string;
  readonly roles: string[];
}

/**
 * Defines the interface for managing identities and verifying permissions.
 */
export interface IdentityManager {
  getIdentity(id: string): Identity | undefined;
  hasRole(identityId: string, role: string): boolean;
  authorize(identityId: string, requiredRole: string): boolean;
}
