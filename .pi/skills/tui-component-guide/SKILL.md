---
name: tui-component-guide
description: Reference guide for using and extending built-in Pi TUI components for rapid UI development.
---
# TUI Component Guide

This skill provides a catalog of built-in components and patterns for implementing common UI interactions in Pi.

## Reference Materials
- **Core Component Library**: [`docs/tui-library.md`](docs/tui-library.md) - Comprehensive list of atomic components and their APIs.
- **Extended Component Patterns**: [`docs/tui-library-ext.md`](docs/tui-library-ext.md) - Higher-level composite components and implementation patterns.

## High-Level Components

### 1. Text Entry & Editing
- **`Input`**: Best for single-line prompts. Supports `onSubmit` and `setValue()`.
- **`Editor`**: Best for multi-line content. 
    - **Autocomplete**: Set a provider using `editor.setAutocompleteProvider(provider)`.
    - **Provider Interface**: Implement `CombinedAutocompleteProvider` to support both slash commands (`/`) and file paths (`Tab`).
    - ** Paste Handling**: Automatically handles large pastes with markers to avoid terminal lag.

### 2. Selection & Configuration
- **`SelectList`**: Use for choosing from a list of items.
    - **Theme**: Customize `selectedPrefix` and `selectedText` to match the application style.
    - **Filtering**: Use `setFilter(text)` to narrow down options.
- **`SettingsList`**: Use for configuration panels.
    - **Value Cycling**: If `values` array is provided, `Enter`/`Space` cycles through options.
    - **Submenus**: Provide a `submenu` callback that returns another `Component` to create nested settings.

### 3. Rich Content & Feedback
- **`Markdown`**: Use for help screens or documentation. Supports syntax highlighting via `highlightCode` in the theme.
- **`Loader`**: Use for async operations.
    - **`CancellableLoader`**: Extends `Loader` with an `AbortSignal`. Pressing `Escape` triggers `onAbort` and signals the async work to stop.
- **`Image`**: Renders inline images via Kitty/iTerm2 protocols.
    - **Constraint**: Use only in `TuiMainScreen` or Kitty-compatible terminals for full support; `TuiAltScreen` in iTerm2 falls back to placeholders.

## Implementation Patterns

### Creating a Custom Dialog
To create a modal interaction:
1. Define a `Container` or `Box` containing the desired components (e.g., `Text` + `Input` + `SelectList`).
2. Use `tui.showOverlay(component, options)` to display it.
3. Handle the "Close" or "Submit" action by calling `handle.hide()`.

### Implementing Autocomplete
To add custom slash commands to an `Editor`:
```typescript
const provider = new CombinedAutocompleteProvider(
  [
    { name: "help", description: "Show help menu" },
    { name: "clear", description: "Clear current buffer" },
  ],
  process.cwd() // Base path for file completions
);
editor.setAutocompleteProvider(provider);
```

## Verification Checklist
- [ ] The correct component was chosen for the interaction (e.g., `SettingsList` vs `SelectList`).
- [ ] `Editor` autocomplete providers are correctly linked.
- [ ] `CancellableLoader` is linked to an `AbortSignal` to prevent leaked async tasks.
- [ ] `Image` components have appropriate fallbacks for unsupported terminals.
