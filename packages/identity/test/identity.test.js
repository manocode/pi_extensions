import { describe, it, expect } from 'vitest';
import { SimpleIdentityManager } from '../src/infrastructure/SimpleIdentityManager.js';
describe('SimpleIdentityManager', () => {
    it('should assign and check roles', () => {
        const manager = new SimpleIdentityManager();
        const userId = 'user-123';
        manager.assignRole(userId, 'user');
        expect(manager.hasPermission(userId, 'tool:execute')).toBe(true);
        expect(manager.hasPermission(userId, 'admin:all')).toBe(false);
    });
    it('should grant all permissions to admin role', () => {
        const manager = new SimpleIdentityManager();
        const adminId = 'admin-123';
        manager.assignRole(adminId, 'admin');
        expect(manager.hasPermission(adminId, 'any:permission')).toBe(true);
    });
    it('should handle users with no identity', () => {
        const manager = new SimpleIdentityManager();
        expect(manager.hasPermission('unknown', 'tool:execute')).toBe(false);
    });
    it('should remove roles correctly', () => {
        const manager = new SimpleIdentityManager();
        const userId = 'user-123';
        manager.assignRole(userId, 'user');
        expect(manager.hasPermission(userId, 'tool:execute')).toBe(true);
        manager.removeRole(userId, 'user');
        expect(manager.hasPermission(userId, 'tool:execute')).toBe(false);
    });
});
//# sourceMappingURL=identity.test.js.map