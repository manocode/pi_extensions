import { describe, it, expect } from 'vitest';
import { EventBus, configManager } from '../src/index.js';
import { ExtensionError } from '../src/errors.js';

describe('Core Package', () => {
  describe('EventBus', () => {
    it('should emit and receive events', () => {
      const bus = new EventBus();
      let receivedData = null;
      bus.subscribe('test-event', (data) => {
        receivedData = data;
      });
      bus.emit('test-event', { foo: 'bar' });
      expect(receivedData).toEqual({ foo: 'bar' });
    });

    it('should handle unsubscribe', () => {
      const bus = new EventBus();
      let count = 0;
      const unsubscribe = bus.subscribe('test-event', () => {
        count++;
      });
      bus.emit('test-event', {});
      unsubscribe();
      bus.emit('test-event', {});
      expect(count).toBe(1);
    });
  });

  describe('ConfigManager', () => {
    it('should get and set config values', () => {
      configManager.set('test-key', 'test-value');
      expect(configManager.get('test-key')).toBe('test-value');
    });

    it('should return default value if not set', () => {
      expect(configManager.get('non-existent', 'default')).toBe('default');
    });
  });

  describe('ExtensionError', () => {
    it('should store code and details', () => {
      const error = new ExtensionError('msg', 'ERR_CODE', { detail: 1 });
      expect(error.message).toBe('msg');
      expect(error.code).toBe('ERR_CODE');
      expect(error.details).toEqual({ detail: 1 });
    });
  });
});
