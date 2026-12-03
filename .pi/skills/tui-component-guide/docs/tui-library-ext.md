# Pi TUI Extended Component Library

Since `@earendil-works/pi-tui` provides a powerful set of primitives, most complex UI elements are built by composing these basic components. This document outlines 20 common "extended" components and the patterns used to implement them.

## Interactive Composite Components

### 1. Button
A clickable element created by wrapping a styled `Box` or `Text` in a `MouseRegion`.

**Visual Representation**:
```text
+-------------+
|  Submit     |  <-- (Clickable)
+-------------+
```

**Pattern**:
```typescript
const button = new MouseRegion(
  new Box(1, 0, (t) => chalk.bgBlue.white(t), new Text("Submit")),
  (event) => {
    if (event.type === "click") {
      console.log("Button Clicked!");
      return { handled: true };
    }
    return undefined;
  }
);
```

### 2. Checkbox
A toggleable input created using `MouseRegion` and a dynamic `Text` prefix.

**Visual Representation**:
```text
[x] Enable Notifications
[ ] Dark Mode
```

**Pattern**:
```typescript
let checked = false;
const checkbox = new MouseRegion(
  new Text(`${checked ? '[x]' : '[ ]'} Option`),
  (event) => {
    if (event.type === "click") {
      checked = !checked;
      checkbox.invalidate(); // Trigger re-render
      return { handled: true };
    }
  }
);
```

### 3. ProgressBar
A visual indicator of progress, typically implemented as a `Box` containing a `Text` component with a dynamic string of blocks.

**Visual Representation**:
```text
Progress: [████████░░░░] 60%
```

**Pattern**:
```typescript
const renderBar = (percent: number) => {
  const width = 20;
  const filled = Math.round(width * (percent / 100));
  const bar = "█".repeat(filled) + "░".repeat(width - filled);
  return new Text(`Progress: [${bar}] ${percent}%`);
};
// Update by replacing the child in a Container or calling invalidate()
```

### 11. Multi-Select List
An extension of `SelectList` that allows toggling multiple items instead of selecting just one.

**Visual Representation**:
```text
[x] Option 1
[ ] Option 2
[x] Option 3
```

**Pattern**:
```typescript
const selectedItems = new Set(["opt1", "opt3"]);
const multiList = new SelectList(items, 5, theme);
multiList.onSelectionChange = (item) => {
  // In a custom implementation, intercept the 'Enter' key to toggle
  // rather than submitting.
};
```

### 12. Search Bar
A combination of an `Input` field and a `SelectList` that updates in real-time.

**Visual Representation**:
```text
Search: [ User Query_ ]
----------------------
> Result 1
  Result 2
  Result 3
```

**Pattern**:
```typescript
const searchInput = new Input();
const resultsList = new SelectList([], 5, theme);
searchInput.onChange = (val) => {
  const filtered = allItems.filter(i => i.label.includes(val));
  resultsList.setItems(filtered);
};
const searchBar = new VStack([searchInput, resultsList]);
```

---

## Layout & Structural Components

### 4. Modal / Dialog
A centered overlay that captures focus, built using `tui.showOverlay` and a `Box` container.

**Visual Representation**:
```text
+---------------------------------------+
|                                       |
|  +---------------------------------+  |
|  |            CONFIRM              |  |
|  |  Are you sure you want to exit? |  |
|  |                                 |  |
|  |      [ Yes ]       [ No ]       |  |
|  +---------------------------------+  |
|                                       |
+---------------------------------------+
```

**Pattern**:
```typescript
const dialog = new Box(1, 1, (t) => chalk.bgBlack(t), new VStack([
  new Text("CONFIRM", { bold: true }),
  new Text("Are you sure?"),
  new HStack([buttonYes, buttonNo])
]));
tui.showOverlay(dialog, { anchor: 'center', width: 40 });
```

### 5. TabBar
A horizontal navigation menu created with an `HStack` of `MouseRegion` components.

**Visual Representation**:
```text
[ Home ]  ( Settings )  [ Profile ]
      ^ Active Tab
```

**Pattern**:
```typescript
const tabs = ["Home", "Settings", "Profile"];
let activeIdx = 0;
const tabBar = new HStack(tabs.map((name, i) => 
  new MouseRegion(
    new Text(name, { bold: activeIdx === i }), 
    (e) => {
      if (e.type === "click") { activeIdx = i; return { handled: true }; }
    }
  )
));
```

### 6. Table
A grid of data implemented as a `VStack` of rows, where each row is an `HStack` of cells.

**Visual Representation**:
```text
 NAME         ROLE       STATUS 
 ------------------------------
 Alice        Dev        Online 
 Bob          Designer   Away   
```

**Pattern**:
```typescript
const header = new HStack([new Text("NAME"), new Text("ROLE")]);
const rows = data.map(item => new HStack([new Text(item.name), new Text(item.role)]));
const table = new VStack([header, ...rows]);
```

### 13. Sidebar
A vertical navigation pane typically fixed to one side of the screen.

**Visual Representation**:
```text
+------------+--------------------------+
|  MENU      |                          |
| > Home     |      Main Content        |
| > Files    |                          |
| > Settings |                          |
+------------+--------------------------+
```

**Pattern**:
```typescript
const sidebar = new Box(1, 1, (t) => chalk.bgGray(t), new VStack([
  new Text("MENU", { bold: true }),
  ...navItems.map(item => new MouseRegion(new Text(`> ${item}`), handleNav))
]));
const layout = new HStack([
  { component: sidebar, basis: 20 },
  { component: mainContent, grow: 1 }
]);
```

### 14. Accordion
A list of collapsible sections, implemented as a `VStack` of headers and conditional children.

**Visual Representation**:
```text
▼ Section 1
  This is the expanded content of
  section 1.
▶ Section 2
▶ Section 3
```

**Pattern**:
```typescript
const sections = [
  { title: "Section 1", content: "Content 1", expanded: true },
  { title: "Section 2", content: "Content 2", expanded: false },
];
const accordion = new VStack(sections.map(s => 
  new VStack([
    new MouseRegion(new Text(`${s.expanded ? '▼' : '▶'} ${s.title}`), (e) => {
      s.expanded = !s.expanded;
      return { handled: true };
    }),
    ...(s.expanded ? [new Text(`  ${s.content}`)] : [])
  ])
));
```

### 15. Card
A styled `Box` containing a header, body, and optionally a footer.

**Visual Representation**:
```text
+-----------------------------+
| Project Alpha               | <--- Header
| --------------------------- |
| Status: Active              | <--- Body
| Version: 1.0.2              |
| --------------------------- |
| [ Edit ]       [ Delete ]  | <--- Footer
+-----------------------------+
```

**Pattern**:
```typescript
const card = new Box(1, 1, (t) => chalk.bgBlack(t), new VStack([
  new Text("Project Alpha", { bold: true }),
  new Text("-------------------"),
  new Text("Status: Active"),
  new Text("-------------------"),
  new HStack([btnEdit, btnDelete])
]));
```

### 16. Split Pane
A layout with a draggable divider that allows resizing two child regions.

**Visual Representation**:
```text
[  Left Pane  ] | [      Right Pane      ]
                ^ Draggable Divider
```

**Pattern**:
```typescript
let splitPos = 30;
const divider = new MouseRegion(new Text("|"), (e) => {
  if (e.type === "drag") {
    splitPos = e.screenX;
    return { handled: true, render: true };
  }
});
const splitPane = new HStack([
  { component: leftPane, basis: splitPos },
  { component: divider, basis: 1 },
  { component: rightPane, grow: 1 }
]);
```

---

## Information & Navigation Components

### 7. Tooltip
A small, temporary overlay that appears when hovering over a `MouseRegion`.

**Visual Representation**:
```text
 [ Button ]
    +--------------+
    | Help message  |
    +--------------+
```

**Pattern**:
```typescript
const region = new MouseRegion(component, (e) => {
  if (e.type === "move") {
    tui.showOverlay(new Text("Help text"), { row: e.screenY + 1, col: e.screenX });
  }
  if (e.type === "release") tui.hideOverlay();
});
```

### 8. Status Bar
A fixed-height bar at the bottom of the screen, usually a `Box` containing `TruncatedText`.

**Visual Representation**:
```text
+--------------------------------------------------------------+
| Ln 12, Col 5 | UTF-8 | Main Branch | [Ready] | 12:00 PM      |
+--------------------------------------------------------------+
```

**Pattern**:
```typescript
const statusBar = new Box(0, 0, (t) => chalk.bgBlue(t), new HStack([
  new TruncatedText("Ln 12, Col 5"),
  new Spacer(1),
  new TruncatedText("12:00 PM")
]));
// Add as the last element in a TuiAltScreen VStack layout
```

### 9. Tree View
A hierarchical list using `VStack` and indented `Text` components.

**Visual Representation**:
```text
▼ src
  ▶ components
    - Button.ts
    - Input.ts
  - index.ts
▼ package.json
```

**Pattern**:
```typescript
const tree = new VStack([
  new Text("▼ src"),
  new Text("  ▶ components", { color: 'blue' }),
  new Text("    - Button.ts"),
  new Text("  - index.ts"),
]);
```

### 10. Breadcrumbs
A navigation path showing the current location, created with an `HStack` of linked text.

**Visual Representation**:
```text
Home > Settings > Network > DNS
```

**Pattern**:
```typescript
const path = ["Home", "Settings", "Network", "DNS"];
const breadcrumbs = new HStack(path.flatMap((name, i) => [
  new Text(name),
  i < path.length - 1 ? new Text(">") : null
].filter(Boolean)));
```

### 17. Toast Notification
A temporary, self-dismissing overlay that appears in a corner of the screen.

**Visual Representation**:
```text
                                +-------------------+
                                | Success: Saved!   |
                                +-------------------+
```

**Pattern**:
```typescript
const toast = new Box(1, 0, (t) => chalk.bgGreen(t), new Text("Success: Saved!"));
const handle = tui.showOverlay(toast, { anchor: 'bottom-right', offsetX: -2, offsetY: -2 });
setTimeout(() => handle.hide(), 3000);
```

### 18. Badge / Tag
A small, highlighted `Box` used to represent a status, category, or priority.

**Visual Representation**:
```text
Feature A  [NEW]
Feature B  [FIXED]
Feature C  [BUG]
```

**Pattern**:
```typescript
const badge = (text: string, color: string) => 
  new Box(0, 0, (t) => chalk[color](t), new Text(text));

const row = new HStack([new Text("Feature A"), badge("NEW", "bgCyan")]);
```

### 19. Console / Log View
A `ScrollView` containing a `VStack` of timestamped log entries.

**Visual Representation**:
```text
+---------------------------------------+
| [10:00:01] Info: Application started   |
| [10:00:05] Warn: Disk space low        |
| [10:00:10] Error: Connection failed   |
+---------------------------------------+
```

**Pattern**:
```typescript
const logs = new VStack();
const logView = new ScrollView(logs, { follow: "end" });

const addLog = (msg: string, level: string) => {
  const timestamp = new Date().toLocaleTimeString();
  logs.addChild(new Text(`[${timestamp}] ${level}: ${msg}`));
  logs.invalidate();
};
```

### 20. Pagination
Navigation controls for moving between pages of a large dataset.

**Visual Representation**:
```text
[ < Prev ]   Page 3 of 12   [ Next > ]
```

**Pattern**:
```typescript
const pagination = new HStack([
  new MouseRegion(new Text("[ < Prev ]"), handlePrev),
  new Text(` Page ${currentPage} of ${totalPages} `),
  new MouseRegion(new Text("[ Next > ]"), handleNext),
]);
```
