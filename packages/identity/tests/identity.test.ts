import { describe, expect, it } from 'vitest';
import { DefaultIdentityManager } from '../src/infrastructure/DefaultIdentityManager.js';

function register(manager: DefaultIdentityManager, id: string) {
    manager.registerIdentity({ id, name: id, roles: [], attributes: {} });
}

describe('DefaultIdentityManager', () => {
    it('should assign and check roles', () => {
        const manager = new DefaultIdentityManager();
        const userId = 'user-123';
        register(manager, userId);

        manager.assignRole(userId, 'user');
        expect(manager.hasPermission(userId, 'tool:execute')).toBe(true);
        expect(manager.hasPermission(userId, 'admin:all')).toBe(false);
    });

    it('should grant all permissions to admin role', () => {
        const manager = new DefaultIdentityManager();
        const adminId = 'admin-123';
        register(manager, adminId);

        manager.assignRole(adminId, 'admin');
        expect(manager.hasPermission(adminId, 'any:permission')).toBe(true);
    });

    it('should handle users with no identity', () => {
        const manager = new DefaultIdentityManager();
        expect(manager.hasPermission('unknown', 'tool:execute')).toBe(false);
    });

    it('should refuse to assign a role to an unregistered identity', () => {
        const manager = new DefaultIdentityManager();
        expect(() => manager.assignRole('missing', 'user')).toThrow("Identity 'missing' not found.");
    });

    it('should remove roles correctly', () => {
        const manager = new DefaultIdentityManager();
        const userId = 'user-123';
        register(manager, userId);

        manager.assignRole(userId, 'user');
        expect(manager.hasPermission(userId, 'tool:execute')).toBe(true);

        manager.removeRole(userId, 'user');
        expect(manager.hasPermission(userId, 'tool:execute')).toBe(false);
    });

    it('should maintain identity attributes', () => {
        const manager = new DefaultIdentityManager();
        const userId = 'user-123';
        register(manager, userId);
        manager.assignRole(userId, 'user');
        const identity = manager.getIdentity(userId);
        expect(identity).toBeDefined();
        expect(identity?.id).toBe(userId);
        expect(identity?.roles).toContain('user');
    });
});
