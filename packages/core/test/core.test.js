"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const index_js_1 = require("../src/index.js");
const errors_js_1 = require("../src/errors.js");
(0, vitest_1.describe)('Core Package', () => {
    (0, vitest_1.describe)('EventBus', () => {
        (0, vitest_1.it)('should emit and receive events', () => {
            const bus = new index_js_1.EventBus();
            let receivedData = null;
            bus.subscribe('test-event', (data) => {
                receivedData = data;
            });
            bus.emit('test-event', { foo: 'bar' });
            (0, vitest_1.expect)(receivedData).toEqual({ foo: 'bar' });
        });
        (0, vitest_1.it)('should handle unsubscribe', () => {
            const bus = new index_js_1.EventBus();
            let count = 0;
            const unsubscribe = bus.subscribe('test-event', () => {
                count++;
            });
            bus.emit('test-event', {});
            unsubscribe();
            bus.emit('test-event', {});
            (0, vitest_1.expect)(count).toBe(1);
        });
    });
    (0, vitest_1.describe)('ConfigManager', () => {
        (0, vitest_1.it)('should get and set config values', () => {
            index_js_1.configManager.set('test-key', 'test-value');
            (0, vitest_1.expect)(index_js_1.configManager.get('test-key')).toBe('test-value');
        });
        (0, vitest_1.it)('should return default value if not set', () => {
            (0, vitest_1.expect)(index_js_1.configManager.get('non-existent', 'default')).toBe('default');
        });
    });
    (0, vitest_1.describe)('ExtensionError', () => {
        (0, vitest_1.it)('should store code and details', () => {
            const error = new errors_js_1.ExtensionError('msg', 'ERR_CODE', { detail: 1 });
            (0, vitest_1.expect)(error.message).toBe('msg');
            (0, vitest_1.expect)(error.code).toBe('ERR_CODE');
            (0, vitest_1.expect)(error.details).toEqual({ detail: 1 });
        });
    });
});
//# sourceMappingURL=core.test.js.map