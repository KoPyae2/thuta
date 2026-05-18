import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useEditorStore } from "../../store/useEditorStore";

interface TabContextMenu {
  x: number;
  y: number;
  path: string;
}

export default function EditorTabs() {
  const openTabs = useEditorStore((s) => s.openTabs);
  const activeFilePath = useEditorStore((s) => s.activeFilePath);
  const unsavedChanges = useEditorStore((s) => s.unsavedChanges);
  const pendingCloseDialog = useEditorStore((s) => s.pendingCloseDialog);
  const openFile = useEditorStore((s) => s.openFile);
  const requestCloseTab = useEditorStore((s) => s.requestCloseTab);
  const closeOthers = useEditorStore((s) => s.closeOthers);
  const closeAll = useEditorStore((s) => s.closeAll);
  const confirmCloseWithSave = useEditorStore((s) => s.confirmCloseWithSave);
  const confirmCloseDiscard = useEditorStore((s) => s.confirmCloseDiscard);
  const cancelClose = useEditorStore((s) => s.cancelClose);

  const [hoveredPath, setHoveredPath] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<TabContextMenu | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const closeMenu = useCallback(() => setContextMenu(null), []);

  useEffect(() => {
    if (!contextMenu) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        closeMenu();
      }
    };
    const scrollHandler = () => closeMenu();
    document.addEventListener("mousedown", handler);
    document.addEventListener("scroll", scrollHandler, true);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("scroll", scrollHandler, true);
    };
  }, [contextMenu, closeMenu]);

  const handleContextMenu = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, path });
  };

  if (openTabs.length === 0) return null;

  return (
    <>
      <div className="flex items-end bg-zinc-900 border-b border-zinc-800 overflow-x-auto hide-scrollbar shrink-0">
        {openTabs.map((tab) => {
          const isActive = tab.path === activeFilePath;
          const isUnsaved = unsavedChanges.has(tab.path);
          const isHovered = hoveredPath === tab.path;

          return (
            <div
              key={tab.path}
              className={`group flex items-center gap-2 h-9 px-3 text-[13px] cursor-pointer select-none border-r border-zinc-800 min-w-0 max-w-[180px] ${
                isActive
                  ? "bg-zinc-800/80 text-zinc-200 border-t-2 border-t-blue-500"
                  : "bg-zinc-900 text-zinc-500 hover:bg-zinc-800/40 hover:text-zinc-300"
              }`}
              onClick={() => openFile(tab.path)}
              onContextMenu={(e) => handleContextMenu(e, tab.path)}
              onMouseEnter={() => setHoveredPath(tab.path)}
              onMouseLeave={() => setHoveredPath(null)}
            >
              <span className="truncate flex-1">{tab.name}</span>
              <div className="w-5 h-5 flex items-center justify-center rounded-sm hover:bg-zinc-700/60 shrink-0">
                {isUnsaved && !isHovered ? (
                  <div className="w-2 h-2 rounded-full bg-white" />
                ) : (
                  <span
                    className="text-[14px] leading-none text-zinc-500 hover:text-zinc-200"
                    onClick={(e) => {
                      e.stopPropagation();
                      requestCloseTab(tab.path);
                    }}
                    role="button"
                    aria-label={`Close ${tab.name}`}
                  >
                    ×
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {contextMenu && (
        <div
          ref={menuRef}
          className="fixed z-[100] py-1 bg-zinc-800 border border-zinc-700 rounded-md shadow-xl shadow-black/50 min-w-40 overflow-hidden"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <MenuItem
            icon={X}
            label="Close"
            onClick={() => {
              requestCloseTab(contextMenu.path);
              closeMenu();
            }}
          />
          <MenuItem
            icon={X}
            label="Close Others"
            onClick={() => {
              closeOthers(contextMenu.path);
              closeMenu();
            }}
          />
          <MenuItem
            icon={X}
            label="Close All"
            onClick={() => {
              closeAll();
              closeMenu();
            }}
          />
        </div>
      )}

      {pendingCloseDialog && (
        <div className="fixed inset-0 z-[200] bg-black/50 flex items-start justify-center pt-32">
          <div className="bg-zinc-800 border border-zinc-600 rounded-lg shadow-2xl shadow-black/60 w-[420px] overflow-hidden">
            <div className="px-5 pt-5 pb-4">
              <p className="text-sm text-zinc-200 font-medium">
                Do you want to save the changes you made to{" "}
                <span className="text-white">{pendingCloseDialog.name}</span>?
              </p>
              <p className="text-xs text-zinc-500 mt-1.5">
                Your changes will be lost if you don&apos;t save them.
              </p>
            </div>
            <div className="flex justify-end gap-2 px-5 pb-5 pt-1">
              <button
                onClick={cancelClose}
                className="px-4 py-1.5 text-xs text-zinc-300 bg-zinc-700 hover:bg-zinc-600 border border-zinc-600 rounded transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmCloseDiscard}
                className="px-4 py-1.5 text-xs text-zinc-300 bg-zinc-700 hover:bg-zinc-600 border border-zinc-600 rounded transition-colors"
              >
                Don&apos;t Save
              </button>
              <button
                onClick={confirmCloseWithSave}
                className="px-4 py-1.5 text-xs text-white bg-blue-600 hover:bg-blue-500 border border-blue-500 rounded transition-colors"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
}: {
  icon: (props: { size?: number; strokeWidth?: number; className?: string }) => React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-700/70 text-left transition-colors"
    >
      <Icon size={14} strokeWidth={1.5} className="shrink-0" />
      <span>{label}</span>
    </button>
  );
}
