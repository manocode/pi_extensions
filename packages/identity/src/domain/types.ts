export interface Identity {
  readonly id: string;
  readonly roles: string[];
  readonly attributes: Record<string, any>;
}

/**
 * Manages agent identities and authorization checks.
 */
export interface IdentityManager {
  getIdentity(id: string): Identity | undefined;
  hasPermission(id: string, permission: string): boolean;
  assignRole(id: string, role: string): void;
  removeRole(id: string, role: string): void;
}
