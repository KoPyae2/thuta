# AGENTS.md

## Architecture

- **Frontend**: React 19 + TypeScript in `src/`, bundled by Vite 7
- **Backend**: Tauri v2 (Rust) in `src-tauri/`
- **State**: Zustand with `persist` middleware (localStorage key `thuta-store`)
- **Styling**: Tailwind CSS v4 via `@tailwindcss/vite` plugin (no config file needed)

```
src/
  main.tsx            entry point
  App.tsx             root layout (3-panel: workspace | editor | terminal)
  components/
    WorkspacePanel.tsx  file tree + workspace management (615 lines, the real app)
    EditorPanel.tsx     placeholder stub
    TerminalPanel.tsx   placeholder stub
  store/
    useStore.ts       single Zustand store with workspaces, opened files, tree state
src-tauri/
  src/main.rs         binary entrypoint, delegates to lib
  src/lib.rs          Tauri builder with plugins (opener, shell, fs, dialog)
  tauri.conf.json     app config, dev port 1420
  capabilities/default.json  fs permissions (recursive scope)
```

## Commands

```bash
npm run dev          # Vite dev server only (port 1420)
npm run build        # tsc --noEmit + vite build
npm run tauri dev    # full Tauri app with hot-reload (auto-starts Vite)
npm run tauri build  # production desktop build
```

The Tauri CLI (`npm run tauri`) manages both frontend and Rust compilation. `tauri dev` automatically runs `npm run dev` as a subprocess (configured in `tauri.conf.json` `beforeDevCommand`).

## Conventions

- **TypeScript strict**: `noUnusedLocals` and `noUnusedParameters` are enforced — unused imports/vars will error during `tsc`
- **Default exports**: Components use `export default function`
- **No tests, no linter, no formatter** configured yet
- **Windows-specific**: The `src-tauri/Cargo.toml` renames the lib to `thuta_app_lib` to avoid a Cargo Windows naming collision (`_lib` suffix is intentional, do not remove)
- **`App.css`** is leftover Tauri template boilerplate; all real styling is in `index.css` (Tailwind)

## Gotchas

- Tauri's `beforeDevCommand` auto-launches Vite — don't start Vite separately before `tauri dev` or you'll get a port conflict (port 1420, `strictPort: true`)
- The file system plugin uses `"fs:scope-app-recursive"` with `"**"` — the app has recursive read/write access to any folder the user opens
- `WorkspacePanel.tsx` is 600+ lines in a single file — the file tree, context menus, rename, create, delete, properties modal, and trust dialog are all colocated there. Split cautiously
- EditorPanel and TerminalPanel are placeholder stubs — the Monaco editor and xterm.js dependencies are installed but not wired up yet

## graphify

This project has a graphify knowledge graph at graphify-out/.

Rules:
- Before answering architecture or codebase questions, read graphify-out/GRAPH_REPORT.md for god nodes and community structure
- If graphify-out/wiki/index.md exists, navigate it instead of reading raw files
- For cross-module "how does X relate to Y" questions, prefer `graphify query "<question>"`, `graphify path "<A>" "<B>"`, or `graphify explain "<concept>"` over grep — these traverse the graph's EXTRACTED + INFERRED edges instead of scanning files
- After modifying code files in this session, run `graphify update .` to keep the graph current (AST-only, no API cost)
