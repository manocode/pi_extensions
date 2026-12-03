# Pi TUI Component Library

This document provides a comprehensive overview of the components available in the `@earendil-works/pi-tui` library. The library uses a component-based architecture where each component implements a `render(width)` method returning an array of strings.

## Layout Components

These components are used to structure the UI and manage the positioning of other components.

### 1. Container
Groups multiple child components together. It acts as a base for other container-like components.
- **Key Method**: `addChild(component)`, `removeChild(component)`

**Example**:
```typescript
const container = new Container();
container.addChild(new Text("Hello"));
container.addChild(new Text("World"));
```

### 2. Box
A container that applies padding and an optional background color to all its children.

**Visual Representation**:
```text
+---------------------------------------+
|  Padded Content                      |
|  (Background Color Applied)          |
|                                      |
+---------------------------------------+
```

**Example**:
```typescript
const box = new Box(1, 1, (text) => chalk.bgGray(text));
box.addChild(new Text("I am inside a box!"));
```

### 3. VStack
A vertical stack that allocates constrained regions for its children.

**Visual Representation**:
```text
[ Component A ]
[ Component B ]
[ Component C ]
```

**Example**:
```typescript
const vstack = new VStack([
  { component: new Text("Header"), basis: "auto" },
  { component: new Text("Body"), grow: 1 },
  { component: new Text("Footer"), basis: "auto" },
]);
```

### 4. HStack
A horizontal stack that allocates constrained regions for its children.

**Visual Representation**:
```text
[ Component A ] | [ Component B ] | [ Component C ]
```

**Example**:
```typescript
const hstack = new HStack([
  { component: new Text("Left"), grow: 1 },
  { component: new Text("Right"), grow: 1 },
]);
```

### 5. ScrollView
Provides a scrollable viewport for a single child component.

**Visual Representation**:
```text
+---------------------------------------+
| Line 1 of long content                |
| Line 2 of long content                |
| Line 3 of long content                |
| (Viewport cuts off here)              |
+---------------------------------------+
   ^ Scrollable Area (Wheel/Keys)
```

**Example**:
```typescript
const scroll = new ScrollView(largeComponent, {
  follow: "end",
  primary: true,
});
```

---

## Basic Content Components

Components used to display static or semi-static information.

### 6. Text
Displays multi-line text with word wrapping and padding.

**Visual Representation**:
```text
  This is a multi-line text that 
  wraps automatically to the 
  terminal width if it is too long.
```

**Example**:
```typescript
const text = new Text("This is a long string that will wrap...");
```

### 7. TruncatedText
A single-line text component that truncates content to fit the available viewport width.

**Visual Representation**:
```text
This is a very long line that will be truncated...
```

**Example**:
```typescript
const truncated = new TruncatedText("This is a very long line that will be truncated...");
```

### 8. Spacer
Adds a specified number of empty lines for vertical spacing between components.

**Visual Representation**:
```text
[Component Above]

(Blank Space)
(Blank Space)

[Component Below]
```

**Example**:
```typescript
const spacer = new Spacer(2); // Adds 2 empty lines
```

### 9. Image
Renders images inline using the Kitty graphics protocol or iTerm2 inline images.

**Visual Representation**:
```text
+---------------------------------------+
|                                       |
|         [ ACTUAL IMAGE DATA ]          |
|         (Rendered by Terminal)        |
|                                       |
+---------------------------------------+
```

**Example**:
```typescript
const image = new Image(base64Data, "image/png", theme);
```

### 10. Markdown
Renders Markdown content with syntax highlighting and custom theming.

**Visual Representation**:
```text
# My Document
This is **bold** and *italic*.

- Item 1
- Item 2

`console.log("Hello");`
```

**Example**:
```typescript
const md = new Markdown("# Hello\n\nSome **bold** text", 1, 1, theme);
```

---

## Interactive Components

Components that accept user input and handle interaction.

### 11. Input
A single-line text input field with horizontal scrolling.

**Visual Representation**:
```text
> Hello World_
```

**Example**:
```typescript
const input = new Input();
input.onSubmit = (val) => console.log(val);
```

### 12. Editor
A full-featured multi-line text editor.

**Visual Representation**:
```text
+---------------------------------------+
| Line 1: The quick brown fox            |
| Line 2: jumps over the lazy dog_       |
| Line 3: Next line starts here          |
+---------------------------------------+
```

**Example**:
```typescript
const editor = new Editor(tui, theme);
editor.onSubmit = (text) => console.log(text);
```

### 13. SelectList
An interactive list where users can navigate and select an item.

**Visual Representation**:
```text
- Option 1
> Option 2 (Highlighted)
- Option 3
```

**Example**:
```typescript
const list = new SelectList([
  { value: "1", label: "Option 1" },
  { value: "2", label: "Option 2" },
], 5, theme);
```

### 14. SettingsList
A specialized list for settings panels that supports value cycling and submenus.

**Visual Representation**:
```text
Theme      : Dark   [^]
Model      : GPT-4   [^]
Language   : TS      [^]
```

**Example**:
```typescript
const settings = new SettingsList([
  { id: "theme", label: "Theme", currentValue: "dark", values: ["dark", "light"] },
], 10, theme, (id, val) => {});
```

---

## Special & Utility Components

### 15. Loader
An animated loading spinner with a customizable message.

**Visual Representation**:
```text
⠋ Loading...
```

**Example**:
```typescript
const loader = new Loader(tui, spinColor, msgColor, "Loading...");
loader.start();
```

### 16. CancellableLoader
An extension of `Loader` that allows users to cancel the operation.

**Visual Representation**:
```text
⠙ Working... (Press Esc to cancel)
```

**Example**:
```typescript
const cLoader = new CancellableLoader(tui, spinColor, msgColor, "Working...");
cLoader.onAbort = () => console.log("Cancelled!");
```

### 17. MouseRegion
A wrapper component that adds mouse event handling to any existing component.

**Visual Representation**:
```text
 [ Clickable Button ]  <-- (Mouse cursor interacts here)
```

**Example**:
```typescript
const clickable = new MouseRegion(new Text("Click Me"), (event) => {
  if (event.type === "click") return { handled: true };
});
```

---

## Core Renderers & Interface

### 18. TUI (Interface)
The shared interface for component management. It has no visual representation of its own but manages the components that do.

### 19. TuiMainScreen
A renderer that outputs to the main terminal buffer.

**Visual Representation**:
```text
(Standard terminal scrollback)
$ npm run start
Welcome to Pi TUI!
[Your App Content]
```

**Example**:
```typescript
const tui = new TuiMainScreen(terminal);
```

### 20. TuiAltScreen
A renderer that uses the terminal's alternate screen buffer to provide a fixed-height viewport.

**Visual Representation**:
```text
+---------------------------------------+
|  APP HEADER                           |
+---------------------------------------+
|                                       |
|         [ MAIN CONTENT AREA ]         |
|                                       |
+---------------------------------------+
|  STATUS BAR                           |
+---------------------------------------+
```

**Example**:
```typescript
const tui = new TuiAltScreen(terminal);
```
