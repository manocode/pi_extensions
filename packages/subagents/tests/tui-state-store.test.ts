import { describe, it, expect, beforeEach } from 'vitest';
import { TUIStateStore } from '../src/infrastructure/tui-state-store.js';

describe('TUIStateStore', () => {
  beforeEach(() => {
    // Clear all states before each test to ensure isolation
    // Since TUIStateStore is a Singleton, we might need a way to clear it
    // Let's add a clearAll method if it doesn't exist or just clear manually
    (TUIStateStore.instance as any).states.clear();
  });

  it('should return default state for new session', () => {
    const state = TUIStateStore.instance.getState('session-1');
    expect(state).toEqual({ isExpanded: true, isPinned: false });
  });

  it('should toggle expansion', () => {
    TUIStateStore.instance.getState('session-1');
    const expanded = TUIStateStore.instance.toggleExpansion('session-1');
    expect(expanded).toBe(false);
    expect(TUIStateStore.instance.getState('session-1').isExpanded).toBe(false);
    
    const expandedAgain = TUIStateStore.instance.toggleExpansion('session-1');
    expect(expandedAgain).toBe(true);
    expect(TUIStateStore.instance.getState('session-1').isExpanded).toBe(true);
  });

  it('should toggle pinning', () => {
    TUIStateStore.instance.getState('session-1');
    const pinned = TUIStateStore.instance.togglePin('session-1');
    expect(pinned).toBe(true);
    expect(TUIStateStore.instance.getState('session-1').isPinned).toBe(true);
  });

  it('should collapse all non-pinned sessions', () => {
    TUIStateStore.instance.getState('session-1'); // expanded=true, pinned=false
    TUIStateStore.instance.getState('session-2'); // expanded=true, pinned=false
    
    TUIStateStore.instance.getState('session-3');
    TUIStateStore.instance.togglePin('session-3'); // expanded=true, pinned=true
    
    TUIStateStore.instance.collapseAll();
    
    expect(TUIStateStore.instance.getState('session-1').isExpanded).toBe(false);
    expect(TUIStateStore.instance.getState('session-2').isExpanded).toBe(false);
    expect(TUIStateStore.instance.getState('session-3').isExpanded).toBe(true);
  });

  it('should expand all non-pinned sessions', () => {
    TUIStateStore.instance.getState('session-1');
    TUIStateStore.instance.toggleExpansion('session-1'); // expanded=false, pinned=false
    
    TUIStateStore.instance.getState('session-2');
    TUIStateStore.instance.togglePin('session-2');
    TUIStateStore.instance.toggleExpansion('session-2'); // expanded=false, pinned=true
    
    TUIStateStore.instance.expandAll();
    
    expect(TUIStateStore.instance.getState('session-1').isExpanded).toBe(true);
    expect(TUIStateStore.instance.getState('session-2').isExpanded).toBe(false);
  });
});
