import { useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { confirm, message } from "@tauri-apps/plugin-dialog";
import {
  ClipboardPaste,
  Copy,
  Info,
  Monitor,
  Pencil,
  Trash2,
} from "lucide-react";
import { useWorkspaceStore } from "../../store/useWorkspaceStore";

export default function ContextMenu() {
  const contextMenu = useWorkspaceStore((s) => s.contextMenu);
  const clipboard = useWorkspaceStore((s) => s.clipboard);
  const selectedNodePaths = useWorkspaceStore((s) => s.selectedNodePaths);
  const closeContextMenu = useWorkspaceStore((s) => s.closeContextMenu);
  const startInlineRename = useWorkspaceStore((s) => s.startInlineRename);
  const setClipboard = useWorkspaceStore((s) => s.setClipboard);
  const loadDirectory = useWorkspaceStore((s) => s.loadDirectory);
  const deleteSelectedItems = useWorkspaceStore((s) => s.deleteSelectedItems);

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        closeContextMenu();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [contextMenu, closeContextMenu]);

  useEffect(() => {
    if (!contextMenu) return;
    const handler = () => closeContextMenu();
    document.addEventListener("scroll", handler, true);
    return () => document.removeEventListener("scroll", handler, true);
  }, [contextMenu, closeContextMenu]);

  if (!contextMenu) return null;

  const { x, y, path, isFolder } = contextMenu;
  const itemName = path.split("/").pop() || path;
  const multiSelect = selectedNodePaths.length > 1;

  const handleCopy = () => {
    setClipboard({ path, isFolder });
    closeContextMenu();
  };

  const handlePaste = async () => {
    if (!clipboard) return;
    const destPath = isFolder ? path : path.substring(0, path.lastIndexOf("/"));
    const srcName = clipboard.path.split("/").pop() || "copy";
    try {
      await invoke("copy_item", {
        src: clipboard.path,
        dest: `${destPath}/${srcName}`,
      });
      await loadDirectory(destPath);
    } catch (e) {
      alert(String(e));
    }
    closeContextMenu();
  };

  const handleRename = () => {
    startInlineRename(path, itemName);
  };

  const handleDelete = async () => {
    const count = selectedNodePaths.length;
    const label = multiSelect
      ? `Are you sure you want to delete ${count} items?`
      : `Are you sure you want to delete "${itemName}"?`;
    const ok = await confirm(label, { title: "Delete", kind: "warning" });
    if (!ok) return;
    try {
      if (multiSelect) {
        await deleteSelectedItems();
      } else {
        await invoke("delete_item", { path, isFolder });
        const parentPath = path.substring(0, path.lastIndexOf("/"));
        await loadDirectory(parentPath);
      }
    } catch (e) {
      alert(String(e));
    }
    closeContextMenu();
  };

  const handleProperties = async () => {
    try {
      const props = await invoke<{
        size: number;
        created: string;
        modified: string;
      }>("get_properties", { path });
      await message(
        `Name: ${itemName}\nSize: ${formatSize(props.size)}\nCreated: ${props.created}\nModified: ${props.modified}`,
        { title: "Properties", kind: "info" }
      );
    } catch (e) {
      alert(String(e));
    }
    closeContextMenu();
  };

  const handleReveal = async () => {
    try {
      await invoke("reveal_in_explorer", { path });
    } catch (e) {
      alert(String(e));
    }
    closeContextMenu();
  };

  return (
    <div
      ref={menuRef}
      className="fixed z-[100] py-1 bg-zinc-800 border border-zinc-700 rounded-md shadow-xl shadow-black/50 min-w-44 overflow-hidden"
      style={{ left: x, top: y }}
    >
      <Item icon={Copy} label="Copy" onClick={handleCopy} />
      <Item
        icon={ClipboardPaste}
        label="Paste"
        onClick={handlePaste}
        disabled={!clipboard}
      />
      <div className="mx-2 my-1 border-t border-zinc-700" />
      <Item icon={Pencil} label="Rename" onClick={handleRename} disabled={multiSelect} />
      <Item icon={Trash2} label={multiSelect ? `Delete (${selectedNodePaths.length})` : "Delete"} onClick={handleDelete} />
      <div className="mx-2 my-1 border-t border-zinc-700" />
      <Item icon={Monitor} label="Reveal in File Explorer" onClick={handleReveal} disabled={multiSelect} />
      <div className="mx-2 my-1 border-t border-zinc-700" />
      <Item icon={Info} label="Properties" onClick={handleProperties} disabled={multiSelect} />
    </div>
  );
}

function Item({
  icon: Icon,
  label,
  onClick,
  disabled,
}: {
  icon: (props: { size?: number; strokeWidth?: number; className?: string }) => React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`w-full flex items-center gap-3 px-3 py-1.5 text-xs text-left transition-colors ${
        disabled
          ? "text-zinc-600 cursor-default"
          : "text-zinc-300 hover:bg-zinc-700/70"
      }`}
    >
      <Icon size={14} strokeWidth={1.5} className="shrink-0" />
      <span>{label}</span>
    </button>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}
