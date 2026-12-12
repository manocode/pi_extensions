export interface Identity {
  readonly id: string;
  readonly name: string;
  readonly roles: string[];
  readonly attributes: Record<string, any>;
}

/**
 * Manages agent identities and authorization checks.
 */
export interface IdentityManager {
  getIdentity(id: string): Identity | undefined;
  hasRole(identityId: string, role: string): boolean;
  hasPermission(id: string, permission: string): boolean;
  authorize(identityId: string, requiredPermission: string): boolean;
  assignRole(id: string, role: string): void;
  removeRole(id: string, role: string): void;
}
