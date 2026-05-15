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

export interface InlineCreateState {
  type: "file" | "folder";
  parentPath: string;
}

interface WorkspaceState {
  workspaces: WorkspaceEntry[];
  activeWorkspaceId: string | null;
  fileTree: FileNode[];
  activeFilePath: string | null;
  selectedNodePath: string | null;
  inlineCreateState: InlineCreateState | null;
  isLoading: boolean;
  error: string | null;

  selectWorkspace: () => Promise<void>;
  addWorkspace: (path: string) => void;
  switchWorkspace: (id: string) => Promise<void>;
  removeWorkspace: (id: string) => void;
  loadDirectory: (path: string) => Promise<void>;
  toggleFolder: (path: string) => Promise<void>;
  setSelectedNode: (path: string) => void;
  selectFile: (path: string) => void;
  refreshWorkspace: () => Promise<void>;
  collapseAll: () => void;
  startInlineCreate: (type: "file" | "folder") => Promise<void>;
  cancelInlineCreate: () => void;
  commitInlineCreate: (name: string) => Promise<void>;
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
      loaded: oldNode.loaded,
      children: oldNode.children,
    };
  });
}

function generateId(): string {
  return crypto.randomUUID();
}

function getActivePath(state: WorkspaceState): string | null {
  if (!state.activeWorkspaceId) return null;
  const active = state.workspaces.find((w) => w.id === state.activeWorkspaceId);
  return active?.path ?? null;
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      workspaces: [],
      activeWorkspaceId: null,
      fileTree: [],
      activeFilePath: null,
      selectedNodePath: null,
      inlineCreateState: null,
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
        const existing = get().workspaces.find((w) => w.path === path);
        if (existing) {
          get().switchWorkspace(existing.id);
          return;
        }

        const name = path.split(/[\\/]/).pop() || path;
        const id = generateId();

        set((state) => ({
          workspaces: [...state.workspaces, { id, name, path }],
          activeWorkspaceId: id,
          fileTree: [],
          activeFilePath: null,
          selectedNodePath: null,
          inlineCreateState: null,
          isLoading: true,
          error: null,
        }));

        get().loadDirectory(path);
      },

      switchWorkspace: async (id: string) => {
        const workspace = get().workspaces.find((w) => w.id === id);
        if (!workspace) return;

        set({
          activeWorkspaceId: id,
          fileTree: [],
          activeFilePath: null,
          selectedNodePath: null,
          inlineCreateState: null,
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
            inlineCreateState: null,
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

      selectFile: (path: string) => {
        set({ activeFilePath: path });
      },

      refreshWorkspace: async () => {
        const activePath = getActivePath(get());
        if (!activePath) return;

        set({ isLoading: true, error: null });
        await get().loadDirectory(activePath);
      },

      collapseAll: () => {
        set((state) => ({
          fileTree: collapseAllNodes(state.fileTree),
          selectedNodePath: null,
          inlineCreateState: null,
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
            parentPath = selectedNodePath.substring(
              0,
              selectedNodePath.lastIndexOf("/")
            );
          }
        } else {
          parentPath = rootPath;
        }

        if (!parentPath) return;

        // Ensure parent folder is loaded and expanded (unless it's the root)
        if (parentPath !== rootPath) {
          const parentNode = findNodeInTree(
            get().fileTree,
            parentPath
          );
          if (parentNode && parentNode.isDir) {
            if (!parentNode.loaded) {
              await get().loadDirectory(parentPath);
            }
            set((state) => ({
              fileTree: updateNodeInTree(
                state.fileTree,
                parentPath,
                (n) => ({ ...n, expanded: true })
              ),
            }));
          }
        }

        set({ inlineCreateState: { type, parentPath } });
      },

      cancelInlineCreate: () => {
        set({ inlineCreateState: null });
      },

      commitInlineCreate: async (name: string) => {
        const { inlineCreateState } = get();
        if (!inlineCreateState) return;

        const { type, parentPath } = inlineCreateState;
        const fullPath = `${parentPath}/${name}`;

        try {
          if (type === "file") {
            await invoke("create_file", { path: fullPath });
          } else {
            await invoke("create_directory", { path: fullPath });
          }
          await get().loadDirectory(parentPath);
        } catch (e) {
          alert(String(e));
        } finally {
          set({ inlineCreateState: null });
        }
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
