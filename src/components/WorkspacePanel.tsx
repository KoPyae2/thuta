import { useCallback, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { useWorkspaceStore } from "../store/useWorkspaceStore";
import ExplorerHeader from "./workspace/ExplorerHeader";
import FileTree from "./workspace/FileTree";

function WorkspacePanel() {
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const isLoading = useWorkspaceStore((s) => s.isLoading);
  const selectWorkspace = useWorkspaceStore((s) => s.selectWorkspace);
  const clearSelectedNodes = useWorkspaceStore((s) => s.clearSelectedNodes);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);

  // Auto-load persisted workspace on app start
  useEffect(() => {
    const state = useWorkspaceStore.getState();
    if (
      state.activeWorkspaceId &&
      state.fileTree.length === 0 &&
      !state.isLoading
    ) {
      const active = state.workspaces.find(
        (w) => w.id === state.activeWorkspaceId
      );
      if (active) {
        state.loadDirectory(active.path);
      }
    }
  }, [activeWorkspaceId]);

  const handleTreeAreaClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) {
        clearSelectedNodes();
      }
    },
    [clearSelectedNodes]
  );

  return (
    <div className="h-full bg-zinc-900 flex flex-col">
      <ExplorerHeader />

      {!activeWorkspace ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <span className="text-xs text-zinc-600 select-none">
            No folder opened
          </span>
          <button
            onClick={selectWorkspace}
            className="px-4 py-1.5 text-xs text-zinc-400 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-md transition-colors"
          >
            Open Folder
          </button>
        </div>
      ) : (
        <div
          className="flex-1 overflow-y-auto hide-scrollbar"
          onClick={handleTreeAreaClick}
        >
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-zinc-600">
              <Loader2
                size={14}
                className="animate-spin"
                strokeWidth={1.5}
              />
              Loading...
            </div>
          ) : (
            <FileTree />
          )}
        </div>
      )}
    </div>
  );
}

export default WorkspacePanel;
