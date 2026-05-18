# Graph Report - .  (2026-05-18)

## Corpus Check
- 71 files · ~71,540 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 110 nodes · 133 edges · 7 communities detected
- Extraction: 90% EXTRACTED · 8% INFERRED · 2% AMBIGUOUS · INFERRED: 10 edges (avg confidence: 0.81)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Frontend Stack and Architecture|Frontend Stack and Architecture]]
- [[_COMMUNITY_Rust File System Backend|Rust File System Backend]]
- [[_COMMUNITY_File Explorer UI Components|File Explorer UI Components]]
- [[_COMMUNITY_Workspace State Management|Workspace State Management]]
- [[_COMMUNITY_App Icon Assets|App Icon Assets]]
- [[_COMMUNITY_Tauri App Entry Points|Tauri App Entry Points]]
- [[_COMMUNITY_Tree Node UI Components|Tree Node UI Components]]

## God Nodes (most connected - your core abstractions)
1. `Zustand Workspace Store` - 13 edges
2. `Load Directory Action` - 10 edges
3. `AGENTS.md Architecture Documentation` - 9 edges
4. `FileNode Type Interface` - 8 edges
5. `Workspace Panel Component` - 7 edges
6. `File Context Menu Component` - 7 edges
7. `File Tree Component` - 7 edges
8. `Tree Node Component` - 7 edges
9. `Thuta App Icon` - 6 edges
10. `Root App Layout Component` - 5 edges

## Surprising Connections (you probably didn't know these)
- `Tailwind CSS v4 Styling` --conceptually_related_to--> `Workspace Panel Component`  [INFERRED]
  AGENTS.md → src/components/WorkspacePanel.tsx
- `Zustand State Management` --conceptually_related_to--> `Zustand Workspace Store`  [INFERRED]
  AGENTS.md → src/store/useWorkspaceStore.ts
- `Root App Layout Component` --implements--> `3-Panel Layout Architecture`  [INFERRED]
  src/App.tsx → AGENTS.md
- `Monaco Editor (planned)` --conceptually_related_to--> `Editor Panel Placeholder`  [INFERRED]
  AGENTS.md → src/components/EditorPanel.tsx
- `xterm.js Terminal (planned)` --conceptually_related_to--> `Terminal Panel Placeholder`  [INFERRED]
  AGENTS.md → src/components/TerminalPanel.tsx

## Hyperedges (group relationships)
- **Three Panel Application Layout** — App_tsx_App, WorkspacePanel_tsx_WorkspacePanel, EditorPanel_tsx_EditorPanel, TerminalPanel_tsx_TerminalPanel [EXTRACTED 1.00]
- **File Explorer Feature** — WorkspacePanel_tsx_WorkspacePanel, ExplorerHeader_tsx_ExplorerHeader, FileTree_tsx_FileTree, TreeNode_tsx_TreeNode, ContextMenu_tsx_ContextMenu, useWorkspaceStore_ts_store [EXTRACTED 1.00]
- **Inline Create and Rename Feature** — TreeNode_tsx_InlineCreateInput, TreeNode_tsx_InlineRenameInput, useWorkspaceStore_ts_commitInlineState, useWorkspaceStore_ts_cancelInlineState, useWorkspaceStore_ts_startInlineCreate, useWorkspaceStore_ts_startInlineRename [EXTRACTED 1.00]
- **Tree Manipulation Utilities** — useWorkspaceStore_ts_findNodeInTree, useWorkspaceStore_ts_updateNodeInTree, useWorkspaceStore_ts_collapseAllNodes, useWorkspaceStore_ts_mergeTreePreservingState, useWorkspaceStore_ts_flattenVisibleTree, useWorkspaceStore_ts_collectExpandedPaths [EXTRACTED 1.00]
- **Tauri File System Operations** — tauri_invoke_open_workspace, tauri_invoke_get_file_tree, tauri_invoke_create_file, tauri_invoke_create_directory, tauri_invoke_rename_item, tauri_invoke_delete_item, tauri_invoke_get_properties, tauri_invoke_reveal_in_explorer, tauri_invoke_copy_item [INFERRED 0.90]
- **Context Menu Actions** — ContextMenu_tsx_handleCopy, ContextMenu_tsx_handlePaste, ContextMenu_tsx_handleRename, ContextMenu_tsx_handleDelete, ContextMenu_tsx_handleProperties, ContextMenu_tsx_handleReveal [EXTRACTED 1.00]
- **Workspace Management** — useWorkspaceStore_ts_selectWorkspace, useWorkspaceStore_ts_addWorkspace, useWorkspaceStore_ts_switchWorkspace, useWorkspaceStore_ts_removeWorkspace, useWorkspaceStore_ts_refreshWorkspace [EXTRACTED 1.00]
- **Node Selection Management** — useWorkspaceStore_ts_setSelectedNode, useWorkspaceStore_ts_toggleSelectNode, useWorkspaceStore_ts_rangeSelectNode, useWorkspaceStore_ts_clearSelectedNodes [INFERRED 0.90]
- **Frontend Technology Stack** — react_framework, typescript_language, vite_bundler, tailwindcss_styling [EXTRACTED 1.00]
- **Framework Logo Assets** — tauri_svg_image, vite_svg_image, react_svg_image [INFERRED 0.90]
- **Thuta App Icon Variants** — thuta_app_icon, windows_icon_set, android_icon_set, ios_icon_set [EXTRACTED 1.00]
- **Icon Design Elements** — neon_circuit_a, blue_purple_gradient, dark_background [EXTRACTED 1.00]

## Communities

### Community 0 - "Frontend Stack and Architecture"
Cohesion: 0.12
Nodes (21): Root App Layout Component, Editor Panel Placeholder, Terminal Panel Placeholder, AGENTS.md Architecture Documentation, index.html Entry Point, React DOM Root Render, Monaco Editor (planned), React 19 Frontend Framework (+13 more)

### Community 1 - "Rust File System Backend"
Cohesion: 0.16
Nodes (8): copy_dir_recursive(), copy_item(), FileEntry, FileProperties, format_timestamp(), get_file_tree(), get_properties(), should_skip()

### Community 2 - "File Explorer UI Components"
Cohesion: 0.27
Nodes (13): File Context Menu Component, Copy Handler, Paste Handler, Properties Handler, Rename Handler, Reveal in Explorer Handler, Explorer Header Component, File Tree Component (+5 more)

### Community 3 - "Workspace State Management"
Cohesion: 0.29
Nodes (11): Delete Handler, FileNode Type Interface, Add Workspace Action, Collapse All Nodes Utility, Delete Selected Items Action, Find Node in Tree Utility, Load Directory Action, Merge Tree Preserving State Utility (+3 more)

### Community 5 - "App Icon Assets"
Cohesion: 0.33
Nodes (7): Android Icon Set, Blue-to-Purple Glow Gradient, Dark Background, iOS Icon Set, Neon Circuit-Style Letter A, Thuta App Icon, Windows Icon Set

### Community 6 - "Tauri App Entry Points"
Cohesion: 0.4
Nodes (2): run(), main()

### Community 7 - "Tree Node UI Components"
Cohesion: 0.6
Nodes (5): Inline Create Input Component, Inline Rename Input Component, Tree Node Component, File Icon Mapper by Extension, Commit Inline State Action

## Ambiguous Edges - Review These
- `Editor Panel Placeholder` → `Zustand Workspace Store`  [AMBIGUOUS]
  src/components/EditorPanel.tsx · relation: conceptually_related_to
- `Terminal Panel Placeholder` → `Zustand Workspace Store`  [AMBIGUOUS]
  src/components/TerminalPanel.tsx · relation: conceptually_related_to
- `Modal Dialog Component` → `Zustand Workspace Store`  [AMBIGUOUS]
  src/components/workspace/Modal.tsx · relation: conceptually_related_to

## Knowledge Gaps
- **9 isolated node(s):** `FileEntry`, `FileProperties`, `Modal Dialog Component`, `File Icon Mapper by Extension`, `Collapse All Nodes Utility` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **Thin community `Tauri App Entry Points`** (5 nodes): `greet()`, `run()`, `main()`, `lib.rs`, `main.rs`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `Editor Panel Placeholder` and `Zustand Workspace Store`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Terminal Panel Placeholder` and `Zustand Workspace Store`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Modal Dialog Component` and `Zustand Workspace Store`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **Why does `Zustand Workspace Store` connect `File Explorer UI Components` to `Frontend Stack and Architecture`, `Workspace State Management`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **Why does `Workspace Panel Component` connect `File Explorer UI Components` to `Frontend Stack and Architecture`, `Workspace State Management`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Zustand Workspace Store` (e.g. with `Flatten Visible Tree Utility` and `Zustand State Management`) actually correct?**
  _`Zustand Workspace Store` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `FileEntry`, `FileProperties`, `Modal Dialog Component` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._