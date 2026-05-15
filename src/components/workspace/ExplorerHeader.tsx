import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  FilePlus,
  FolderPlus,
  FoldVertical,
  Plus,
  RefreshCw,
} from "lucide-react";
import { useWorkspaceStore } from "../../store/useWorkspaceStore";

export default function ExplorerHeader() {
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const switchWorkspace = useWorkspaceStore((s) => s.switchWorkspace);
  const selectWorkspace = useWorkspaceStore((s) => s.selectWorkspace);
  const refreshWorkspace = useWorkspaceStore((s) => s.refreshWorkspace);
  const collapseAll = useWorkspaceStore((s) => s.collapseAll);
  const startInlineCreate = useWorkspaceStore((s) => s.startInlineCreate);

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);

  // Close menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [menuOpen]);

  const handleSwitch = useCallback(
    (id: string) => {
      setMenuOpen(false);
      switchWorkspace(id);
    },
    [switchWorkspace]
  );

  const handleAddWorkspace = useCallback(async () => {
    setMenuOpen(false);
    await selectWorkspace();
  }, [selectWorkspace]);

  const handleNewFile = useCallback(() => {
    startInlineCreate("file");
  }, [startInlineCreate]);

  const handleNewFolder = useCallback(() => {
    startInlineCreate("folder");
  }, [startInlineCreate]);

  return (
    <div className="shrink-0">
      {/* Main header row */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-800">
        <span className="text-xs font-semibold text-zinc-400 uppercase tracking-widest select-none">
          Explorer
        </span>
        <div className="flex items-center gap-0.5">
          <button
            onClick={handleNewFile}
            className="p-1 rounded hover:bg-zinc-700/50 text-zinc-500 hover:text-zinc-300 transition-colors"
            title="New File"
          >
            <FilePlus size={16} strokeWidth={1.5} />
          </button>
          <button
            onClick={handleNewFolder}
            className="p-1 rounded hover:bg-zinc-700/50 text-zinc-500 hover:text-zinc-300 transition-colors"
            title="New Folder"
          >
            <FolderPlus size={16} strokeWidth={1.5} />
          </button>
          <button
            onClick={refreshWorkspace}
            className="p-1 rounded hover:bg-zinc-700/50 text-zinc-500 hover:text-zinc-300 transition-colors"
            title="Refresh Explorer"
          >
            <RefreshCw size={16} strokeWidth={1.5} />
          </button>
          <button
            onClick={collapseAll}
            className="p-1 rounded hover:bg-zinc-700/50 text-zinc-500 hover:text-zinc-300 transition-colors"
            title="Collapse Folders"
          >
            <FoldVertical size={16} strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Workspace selector row */}
      {workspaces.length > 0 && (
        <div className="relative border-b border-zinc-800/50">
          <button
            ref={buttonRef}
            onClick={() => setMenuOpen((v) => !v)}
            className="w-full flex items-center gap-1.5 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800/50 transition-colors cursor-pointer select-none"
          >
            <span className="truncate flex-1 text-left">
              {activeWorkspace?.name ?? "No workspace"}
            </span>
            <ChevronDown
              size={12}
              className={`shrink-0 text-zinc-500 transition-transform duration-150 ${
                menuOpen ? "rotate-180" : ""
              }`}
              strokeWidth={1.5}
            />
          </button>

          {menuOpen && (
            <div
              ref={menuRef}
              className="absolute left-2 right-2 top-full z-50 mt-0.5 py-1 bg-zinc-800 border border-zinc-700 rounded-md shadow-xl shadow-black/40 overflow-hidden"
            >
              {workspaces.map((w) => (
                <button
                  key={w.id}
                  onClick={() => handleSwitch(w.id)}
                  className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left transition-colors ${
                    w.id === activeWorkspaceId
                      ? "text-blue-400 bg-blue-500/10"
                      : "text-zinc-300 hover:bg-zinc-700/70"
                  }`}
                >
                  <span className="truncate flex-1">{w.name}</span>
                  {w.id === activeWorkspaceId && (
                    <Check size={12} className="shrink-0" strokeWidth={2} />
                  )}
                </button>
              ))}
              <div className="mx-2 my-1 border-t border-zinc-700" />
              <button
                onClick={handleAddWorkspace}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700/70 transition-colors text-left"
              >
                <Plus size={12} strokeWidth={2} />
                <span>Add Workspace...</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
