import { create } from "zustand";
import { persist } from "zustand/middleware";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export interface FileNode {
  name: string;
  path: string;
  isDir: boolean;
  children: FileNode[] | null;
  loaded: boolean;
  expanded: boolean;
}

export interface WorkspaceEntry {
  id: string;
  name: string;
  path: string;
}

export interface InlineState {
  type: "create_file" | "create_folder" | "rename";
  targetPath: string;
  currentName?: string;
}

export interface ContextMenuState {
  x: number;
  y: number;
  path: string;
  isFolder: boolean;
}

export interface ClipboardState {
  path: string;
  isFolder: boolean;
}

interface WorkspaceState {
  workspaces: WorkspaceEntry[];
  activeWorkspaceId: string | null;
  fileTree: FileNode[];
  activeFilePath: string | null;
  selectedNodePaths: string[];
  lastClickedPath: string | null;
  inlineState: InlineState | null;
  contextMenu: ContextMenuState | null;
  clipboard: ClipboardState | null;
  isLoading: boolean;
  error: string | null;

  selectWorkspace: () => Promise<void>;
  addWorkspace: (path: string) => void;
  switchWorkspace: (id: string) => Promise<void>;
  removeWorkspace: (id: string) => void;
  loadDirectory: (path: string) => Promise<void>;
  toggleFolder: (path: string) => Promise<void>;
  setSelectedNode: (path: string) => void;
  toggleSelectNode: (path: string) => void;
  rangeSelectNode: (path: string, flatNodes: string[]) => void;
  clearSelectedNodes: () => void;
  selectFile: (path: string) => void;
  refreshWorkspace: () => Promise<void>;
  collapseAll: () => void;
  startInlineCreate: (type: "file" | "folder") => Promise<void>;
  startInlineRename: (path: string, currentName: string) => void;
  cancelInlineState: () => void;
  commitInlineState: (name: string) => Promise<void>;
  openContextMenu: (payload: ContextMenuState) => void;
  closeContextMenu: () => void;
  setClipboard: (payload: ClipboardState | null) => void;
  deleteSelectedItems: () => Promise<void>;
  initFsWatcher: () => Promise<void>;
}

function findNodeInTree(
  nodes: FileNode[],
  targetPath: string
): FileNode | undefined {
  for (const node of nodes) {
    if (node.path === targetPath) return node;
    if (node.children) {
      const found = findNodeInTree(node.children, targetPath);
      if (found) return found;
    }
  }
  return undefined;
}

function updateNodeInTree(
  nodes: FileNode[],
  targetPath: string,
  updater: (node: FileNode) => FileNode
): FileNode[] {
  return nodes.map((node) => {
    if (node.path === targetPath) {
      return updater(node);
    }
    if (node.children && targetPath.startsWith(node.path + "/")) {
      return {
        ...node,
        children: updateNodeInTree(node.children, targetPath, updater),
      };
    }
    return node;
  });
}

function collapseAllNodes(nodes: FileNode[]): FileNode[] {
  return nodes.map((node) => ({
    ...node,
    expanded: false,
    children: node.children ? collapseAllNodes(node.children) : null,
  }));
}

function mergeTreePreservingState(
  oldNodes: FileNode[],
  newNodes: FileNode[]
): FileNode[] {
  return newNodes.map((newNode) => {
    const oldNode = oldNodes.find((n) => n.path === newNode.path);
    if (!oldNode) return newNode;
    return {
      ...newNode,
      expanded: oldNode.expanded,
    };
  });
}

function collectExpandedPaths(nodes: FileNode[]): string[] {
  const paths: string[] = [];
  for (const node of nodes) {
    if (node.isDir && node.expanded) {
      paths.push(node.path);
      if (node.children) {
        paths.push(...collectExpandedPaths(node.children));
      }
    }
  }
  return paths;
}

function generateId(): string {
  return crypto.randomUUID();
}

function getActivePath(state: WorkspaceState): string | null {
  if (!state.activeWorkspaceId) return null;
  const active = state.workspaces.find((w) => w.id === state.activeWorkspaceId);
  return active?.path?.replace(/\\/g, "/") ?? null;
}

function dirname(p: string): string {
  const idx = p.lastIndexOf("/");
  return idx === -1 ? p : p.substring(0, idx);
}

export function flattenVisibleTree(nodes: FileNode[]): string[] {
  const paths: string[] = [];
  for (const node of nodes) {
    paths.push(node.path);
    if (node.isDir && node.expanded && node.children && node.children.length > 0) {
      paths.push(...flattenVisibleTree(node.children));
    }
  }
  return paths;
}

// --- File system watcher module-level state ---
let fsDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let fsUnlisten: (() => void) | null = null;
const DEBOUNCE_MS = 300;

async function startWatchingPath(store: ReturnType<typeof useWorkspaceStore.getState>) {
  const activePath = store.activeWorkspaceId
    ? store.workspaces.find((w) => w.id === store.activeWorkspaceId)?.path
    : null;
  if (!activePath) return;
  try {
    await invoke("watch_directory", { path: activePath });
  } catch {
    // watcher may fail silently
  }
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      workspaces: [],
      activeWorkspaceId: null,
      fileTree: [],
      activeFilePath: null,
      selectedNodePaths: [],
      lastClickedPath: null,
      inlineState: null,
      contextMenu: null,
      clipboard: null,
      isLoading: false,
      error: null,

      selectWorkspace: async () => {
        try {
          const path = await invoke<string>("open_workspace");
          if (!path) return;
          get().addWorkspace(path);
        } catch {
          // user cancelled or dialog failed
        }
      },

      addWorkspace: (path: string) => {
        const normalized = path.replace(/\\/g, "/");
        const existing = get().workspaces.find((w) => w.path === normalized);
        if (existing) {
          get().switchWorkspace(existing.id);
          return;
        }

        const name = path.split(/[\\/]/).pop() || path;
        const id = generateId();

        set((state) => ({
          workspaces: [...state.workspaces, { id, name, path: normalized }],
          activeWorkspaceId: id,
          fileTree: [],
          activeFilePath: null,
          selectedNodePaths: [],
          lastClickedPath: null,
          inlineState: null,
          contextMenu: null,
          isLoading: true,
          error: null,
        }));

        get().loadDirectory(normalized);
        startWatchingPath(get()).catch(() => {});
      },

      switchWorkspace: async (id: string) => {
        const workspace = get().workspaces.find((w) => w.id === id);
        if (!workspace) return;

        const wsPath = workspace.path.replace(/\\/g, "/");

        set({
          activeWorkspaceId: id,
          fileTree: [],
          activeFilePath: null,
          selectedNodePaths: [],
          lastClickedPath: null,
          inlineState: null,
          contextMenu: null,
          isLoading: true,
          error: null,
        });

        await get().loadDirectory(wsPath);
        startWatchingPath(get()).catch(() => {});
      },

      removeWorkspace: (id: string) => {
        set((state) => {
          const remaining = state.workspaces.filter((w) => w.id !== id);
          const nextActive =
            state.activeWorkspaceId === id
              ? remaining[0]?.id ?? null
              : state.activeWorkspaceId;

          return {
            workspaces: remaining,
            activeWorkspaceId: nextActive,
            fileTree: nextActive ? state.fileTree : [],
            activeFilePath: nextActive ? state.activeFilePath : null,
            selectedNodePaths: nextActive ? state.selectedNodePaths : [],
            lastClickedPath: null,
            inlineState: null,
            contextMenu: null,
          };
        });

        const { activeWorkspaceId, workspaces } = get();
        if (activeWorkspaceId) {
          const active = workspaces.find((w) => w.id === activeWorkspaceId);
          if (active) {
            get().loadDirectory(active.path.replace(/\\/g, "/"));
          }
        }
        startWatchingPath(get()).catch(() => {});
      },

      loadDirectory: async (path: string) => {
        try {
          const children = await invoke<FileNode[]>("get_file_tree", { path });
          set((state) => {
            const activePath = getActivePath(state);
            const isRoot = activePath === path;

            if (isRoot) {
              return {
                fileTree: mergeTreePreservingState(state.fileTree, children),
                isLoading: false,
                error: null,
              };
            }
            return {
              fileTree: updateNodeInTree(state.fileTree, path, (node) => ({
                ...node,
                children,
                loaded: true,
              })),
              isLoading: false,
              error: null,
            };
          });
        } catch (e) {
          set({ error: String(e), isLoading: false });
        }
      },

      toggleFolder: async (path: string) => {
        const { fileTree } = get();
        const node = findNodeInTree(fileTree, path);
        if (!node) return;

        if (!node.loaded) {
          await get().loadDirectory(path);
        }

        set((state) => ({
          fileTree: updateNodeInTree(state.fileTree, path, (n) => ({
            ...n,
            expanded: !n.expanded,
          })),
        }));
      },

      setSelectedNode: (path: string) => {
        set({ selectedNodePaths: [path], lastClickedPath: path });
      },

      toggleSelectNode: (path: string) => {
        set((state) => {
          const has = state.selectedNodePaths.includes(path);
          return {
            selectedNodePaths: has
              ? state.selectedNodePaths.filter((p) => p !== path)
              : [...state.selectedNodePaths, path],
            lastClickedPath: path,
          };
        });
      },

      rangeSelectNode: (path: string, flatNodes: string[]) => {
        set((state) => {
          const last = state.lastClickedPath;
          if (!last || !flatNodes.includes(last)) {
            return { selectedNodePaths: [path], lastClickedPath: path };
          }
          const a = flatNodes.indexOf(last);
          const b = flatNodes.indexOf(path);
          if (a === -1 || b === -1) {
            return { selectedNodePaths: [path], lastClickedPath: path };
          }
          const start = Math.min(a, b);
          const end = Math.max(a, b);
          return {
            selectedNodePaths: flatNodes.slice(start, end + 1),
            lastClickedPath: path,
          };
        });
      },

      clearSelectedNodes: () => {
        set({ selectedNodePaths: [], lastClickedPath: null });
      },

      selectFile: (path: string) => {
        set({ activeFilePath: path });
      },

      refreshWorkspace: async () => {
        const activePath = getActivePath(get());
        if (!activePath) return;

        const expandedPaths = collectExpandedPaths(get().fileTree);

        set({ isLoading: true, error: null });
        await get().loadDirectory(activePath);

        for (const path of expandedPaths) {
          await get().loadDirectory(path);
        }

        set({ isLoading: false });
      },

      collapseAll: () => {
        set((state) => ({
          fileTree: collapseAllNodes(state.fileTree),
          selectedNodePaths: [],
          lastClickedPath: null,
          inlineState: null,
          contextMenu: null,
        }));
      },

      startInlineCreate: async (type: "file" | "folder") => {
        const {
          lastClickedPath,
          selectedNodePaths,
          fileTree,
          activeWorkspaceId,
          workspaces,
        } = get();

        const activeWorkspace = workspaces.find(
          (w) => w.id === activeWorkspaceId
        );
        const rootPath = activeWorkspace?.path?.replace(/\\/g, "/") ?? "";

        // Use the last-clicked path (or first in selection) to determine parent
        const targetPath = lastClickedPath ?? selectedNodePaths[0] ?? null;
        let parentPath: string;

        if (targetPath) {
          const node = findNodeInTree(fileTree, targetPath);
          if (node?.isDir) {
            parentPath = targetPath;
          } else {
            parentPath = dirname(targetPath);
          }
        } else {
          parentPath = rootPath;
        }

        if (!parentPath) return;

        if (parentPath !== rootPath) {
          const parentNode = findNodeInTree(get().fileTree, parentPath);
          if (parentNode && parentNode.isDir) {
            if (!parentNode.loaded) {
              await get().loadDirectory(parentPath);
            }
            set((state) => ({
              fileTree: updateNodeInTree(state.fileTree, parentPath, (n) => ({
                ...n,
                expanded: true,
              })),
            }));
          }
        }

        set({
          inlineState: {
            type: type === "file" ? "create_file" : "create_folder",
            targetPath: parentPath,
          },
          contextMenu: null,
        });
      },

      startInlineRename: (path: string, currentName: string) => {
        set({
          inlineState: {
            type: "rename",
            targetPath: path,
            currentName,
          },
          contextMenu: null,
        });
      },

      cancelInlineState: () => {
        set({ inlineState: null });
      },

      commitInlineState: async (name: string) => {
        const { inlineState } = get();
        if (!inlineState) return;

        const { type, targetPath } = inlineState;

        try {
          if (type === "create_file") {
            await invoke("create_file", { path: `${targetPath}/${name}` });
          } else if (type === "create_folder") {
            await invoke("create_directory", { path: `${targetPath}/${name}` });
          } else if (type === "rename") {
            const parentDir = dirname(targetPath);
            const newPath = `${parentDir}/${name}`;
            await invoke("rename_item", { oldPath: targetPath, newPath });
          }

          const reloadPath =
            type === "rename" ? dirname(targetPath) : targetPath;
          await get().loadDirectory(reloadPath);

          if (type === "rename") {
            const newParentDir = dirname(targetPath);
            const newPath = `${newParentDir}/${name}`;
            if (get().activeFilePath === targetPath) {
              set({ activeFilePath: newPath });
            }
            set((state) => ({
              selectedNodePaths: state.selectedNodePaths.map((p) =>
                p === targetPath ? newPath : p
              ),
              lastClickedPath:
                state.lastClickedPath === targetPath
                  ? newPath
                  : state.lastClickedPath,
            }));
          }
        } catch (e) {
          alert(String(e));
        } finally {
          set({ inlineState: null });
        }
      },

      openContextMenu: (payload: ContextMenuState) => {
        set({ contextMenu: payload });
      },

      closeContextMenu: () => {
        set({ contextMenu: null });
      },

      setClipboard: (payload: ClipboardState | null) => {
        set({ clipboard: payload });
      },

      deleteSelectedItems: async () => {
        const paths = [...get().selectedNodePaths];
        if (paths.length === 0) return;

        const parents = new Set<string>();

        try {
          for (const p of paths) {
            const node = findNodeInTree(get().fileTree, p);
            await invoke("delete_item", { path: p, isFolder: node?.isDir ?? false });
            parents.add(dirname(p));
          }

          for (const parent of parents) {
            await get().loadDirectory(parent);
          }
        } catch (e) {
          alert(String(e));
        }

        set({ selectedNodePaths: [], lastClickedPath: null });
      },

      initFsWatcher: async () => {
        // Clean up previous listener
        fsUnlisten?.();

        const unlisten = await listen("fs-change", () => {
          // Debounce: clear pending timer and start a new one
          if (fsDebounceTimer) clearTimeout(fsDebounceTimer);
          fsDebounceTimer = setTimeout(() => {
            const state = useWorkspaceStore.getState();
            if (!state.activeWorkspaceId) return;
            // Use refreshWorkspace to reload the tree
            state.refreshWorkspace();
          }, DEBOUNCE_MS);
        });

        fsUnlisten = unlisten;

        // Start watching current workspace if any
        startWatchingPath(get());
      },
    }),
    {
      name: "thuta-workspace-storage",
      partialize: (state) => ({
        workspaces: state.workspaces,
        activeWorkspaceId: state.activeWorkspaceId,
      }),
    }
  )
);
