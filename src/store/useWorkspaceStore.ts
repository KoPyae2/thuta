import { create } from "zustand";
import { persist } from "zustand/middleware";
import { invoke } from "@tauri-apps/api/core";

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
  selectedNodePath: string | null;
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
  clearSelectedNode: () => void;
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

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      workspaces: [],
      activeWorkspaceId: null,
      fileTree: [],
      activeFilePath: null,
      selectedNodePath: null,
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
          selectedNodePath: null,
          inlineState: null,
          contextMenu: null,
          isLoading: true,
          error: null,
        }));

        get().loadDirectory(normalized);
      },

      switchWorkspace: async (id: string) => {
        const workspace = get().workspaces.find((w) => w.id === id);
        if (!workspace) return;

        set({
          activeWorkspaceId: id,
          fileTree: [],
          activeFilePath: null,
          selectedNodePath: null,
          inlineState: null,
          contextMenu: null,
          isLoading: true,
          error: null,
        });

        await get().loadDirectory(workspace.path);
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
            selectedNodePath: nextActive ? state.selectedNodePath : null,
            inlineState: null,
            contextMenu: null,
          };
        });

        const { activeWorkspaceId, workspaces } = get();
        if (activeWorkspaceId) {
          const active = workspaces.find((w) => w.id === activeWorkspaceId);
          if (active) {
            get().loadDirectory(active.path);
          }
        }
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
        set({ selectedNodePath: path });
      },

      clearSelectedNode: () => {
        set({ selectedNodePath: null });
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
          selectedNodePath: null,
          inlineState: null,
          contextMenu: null,
        }));
      },

      startInlineCreate: async (type: "file" | "folder") => {
        const {
          selectedNodePath,
          fileTree,
          activeWorkspaceId,
          workspaces,
        } = get();

        const activeWorkspace = workspaces.find(
          (w) => w.id === activeWorkspaceId
        );
        const rootPath = activeWorkspace?.path ?? "";

        let parentPath: string;

        if (selectedNodePath) {
          const node = findNodeInTree(fileTree, selectedNodePath);
          if (node?.isDir) {
            parentPath = selectedNodePath;
          } else {
            parentPath = dirname(selectedNodePath);
          }
        } else {
          parentPath = rootPath;
        }

        if (!parentPath) return;

        // Ensure parent folder is loaded and expanded (unless it's the root)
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

          // Reload the relevant directory
          const reloadPath =
            type === "rename" ? dirname(targetPath) : targetPath;
          await get().loadDirectory(reloadPath);

          // If we renamed the active file, update its path
          if (type === "rename" && get().activeFilePath === targetPath) {
            const parentDir = dirname(targetPath);
            set({ activeFilePath: `${parentDir}/${name}` });
          }
          // If we renamed the selected node, update its path
          if (type === "rename" && get().selectedNodePath === targetPath) {
            const parentDir = dirname(targetPath);
            set({ selectedNodePath: `${parentDir}/${name}` });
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
