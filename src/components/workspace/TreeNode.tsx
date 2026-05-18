import { memo, useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, File, FileCode, FileJson, FileText, FileType, Folder, FolderOpen, Image } from "lucide-react";
import {
  useWorkspaceStore,
  type FileNode,
  type InlineState,
} from "../../store/useWorkspaceStore";

interface TreeNodeProps {
  node: FileNode;
  depth: number;
  selectedNodePaths: string[];
  inlineState: InlineState | null;
  flatNodes: string[];
  onToggleFolder: (path: string) => void;
  onSelectNode: (path: string) => void;
  onToggleSelect: (path: string) => void;
  onRangeSelect: (path: string, flatNodes: string[]) => void;
  onSelectFile: (path: string) => void;
  onContextMenu: (
    e: React.MouseEvent,
    path: string,
    isFolder: boolean
  ) => void;
}

function getFileIcon(name: string) {
  const ext = name.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "ts":
    case "tsx":
      return { Icon: FileType, color: "text-cyan-400" };
    case "js":
    case "jsx":
      return { Icon: FileType, color: "text-yellow-400" };
    case "json":
      return { Icon: FileJson, color: "text-yellow-400" };
    case "css":
    case "scss":
    case "less":
      return { Icon: FileType, color: "text-blue-400" };
    case "html":
      return { Icon: FileCode, color: "text-orange-400" };
    case "md":
    case "txt":
      return { Icon: FileText, color: "text-zinc-400" };
    case "png":
    case "jpg":
    case "jpeg":
    case "gif":
    case "svg":
    case "ico":
      return { Icon: Image, color: "text-green-400" };
    case "rs":
      return { Icon: FileCode, color: "text-orange-400" };
    case "toml":
    case "yaml":
    case "yml":
      return { Icon: FileText, color: "text-zinc-400" };
    default:
      return { Icon: File, color: "text-zinc-500" };
  }
}

export function InlineCreateInput({
  type,
  depth,
}: {
  type: "file" | "folder";
  depth: number;
}) {
  const commitInlineState = useWorkspaceStore((s) => s.commitInlineState);
  const cancelInlineState = useWorkspaceStore((s) => s.cancelInlineState);

  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [committing, setCommitting] = useState(false);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && value.trim() && !committing) {
      setCommitting(true);
      commitInlineState(value.trim());
    } else if (e.key === "Escape") {
      cancelInlineState();
    }
  };

  const handleBlur = () => {
    if (!committing) {
      cancelInlineState();
    }
  };

  const paddingLeft = depth * 16 + 8;

  return (
    <div
      className="flex items-center h-7"
      style={{ paddingLeft: `${paddingLeft}px` }}
    >
      {type === "file" ? (
        <File size={16} className="mr-1.5 text-zinc-500 shrink-0" strokeWidth={1.5} />
      ) : (
        <FolderOpen size={16} className="mr-1.5 text-amber-400/80 shrink-0" strokeWidth={1.5} />
      )}
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        placeholder={type === "file" ? "filename" : "foldername"}
        className="flex-1 bg-zinc-800/60 text-sm text-zinc-200 outline-none border border-blue-500/50 rounded-sm px-2 py-px mr-3 placeholder:text-zinc-600"
        spellCheck={false}
      />
    </div>
  );
}

function InlineRenameInput({
  currentName,
  depth,
}: {
  currentName: string;
  depth: number;
}) {
  const commitInlineState = useWorkspaceStore((s) => s.commitInlineState);
  const cancelInlineState = useWorkspaceStore((s) => s.cancelInlineState);

  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(currentName);
  const [committing, setCommitting] = useState(false);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && value.trim() && !committing) {
      setCommitting(true);
      commitInlineState(value.trim());
    } else if (e.key === "Escape") {
      cancelInlineState();
    }
  };

  const handleBlur = () => {
    if (!committing) {
      cancelInlineState();
    }
  };

  const paddingLeft = depth * 16 + 8 + 14 + 2 + 16 + 6;

  return (
    <div
      className="flex items-center h-7 bg-blue-900/40"
      style={{ paddingLeft: `${paddingLeft}px` }}
    >
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        className="flex-1 bg-zinc-800/60 text-sm text-zinc-200 outline-none border border-blue-500/50 rounded-sm px-2 py-px mr-3"
        spellCheck={false}
      />
    </div>
  );
}

const TreeNode = memo(function TreeNode({
  node,
  depth,
  selectedNodePaths,
  inlineState,
  flatNodes,
  onToggleFolder,
  onSelectNode,
  onToggleSelect,
  onRangeSelect,
  onSelectFile,
  onContextMenu,
}: TreeNodeProps) {
  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (e.ctrlKey || e.metaKey) {
        onToggleSelect(node.path);
      } else if (e.shiftKey) {
        onRangeSelect(node.path, flatNodes);
      } else {
        onSelectNode(node.path);
      }
      if (node.isDir && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        onToggleFolder(node.path);
      } else if (!node.isDir) {
        onSelectFile(node.path);
      }
    },
    [node, flatNodes, onToggleFolder, onSelectNode, onToggleSelect, onRangeSelect, onSelectFile]
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!selectedNodePaths.includes(node.path)) {
        onSelectNode(node.path);
      }
      onContextMenu(e, node.path, node.isDir);
    },
    [node, selectedNodePaths, onSelectNode, onContextMenu]
  );

  const isSelected = selectedNodePaths.includes(node.path);
  const isRenaming =
    inlineState?.type === "rename" && inlineState.targetPath === node.path;
  const isCreateParent =
    inlineState &&
    inlineState.type !== "rename" &&
    inlineState.targetPath === node.path;

  const paddingLeft = depth * 16 + 8;

  if (isRenaming) {
    return <InlineRenameInput currentName={node.name} depth={depth} />;
  }

  const fileIcon = node.isDir ? null : getFileIcon(node.name);
  const { Icon: FolderIcon = Folder } = node.isDir
    ? { Icon: node.expanded ? FolderOpen : Folder }
    : {};

  return (
    <div>
      <div
        className={`flex items-center h-7 cursor-pointer text-[13px] select-none ${
          isSelected
            ? "bg-blue-500/20 text-white"
            : "text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200"
        }`}
        style={{ paddingLeft: `${paddingLeft}px` }}
        onClick={handleClick}
        onContextMenu={handleContextMenu}
        role="treeitem"
        aria-expanded={node.isDir ? node.expanded : undefined}
        aria-selected={isSelected}
      >
        {node.isDir ? (
          <ChevronRight
            size={14}
            className={`mr-0.5 min-w-[14px] transition-transform duration-150 ${
              node.expanded ? "rotate-90" : ""
            }`}
            strokeWidth={1.5}
          />
        ) : (
          <span className="w-[14px] mr-0.5" />
        )}
        {node.isDir ? (
          <FolderIcon
            size={16}
            className="mr-1.5 text-amber-400/80 shrink-0"
            strokeWidth={1.5}
          />
        ) : fileIcon ? (
          <fileIcon.Icon
            size={16}
            className={`mr-1.5 shrink-0 ${fileIcon.color}`}
            strokeWidth={1.5}
          />
        ) : (
          <File size={16} className="mr-1.5 text-zinc-500 shrink-0" strokeWidth={1.5} />
        )}
        <span className="truncate">{node.name}</span>
      </div>

      {node.isDir && node.expanded && (
        <div>
          {isCreateParent && (
            <InlineCreateInput
              type={inlineState!.type === "create_file" ? "file" : "folder"}
              depth={depth + 1}
            />
          )}
          {node.children &&
            node.children.length > 0 &&
            node.children.map((child) => (
              <TreeNode
                key={child.path}
                node={child}
                depth={depth + 1}
                selectedNodePaths={selectedNodePaths}
                inlineState={inlineState}
                flatNodes={flatNodes}
                onToggleFolder={onToggleFolder}
                onSelectNode={onSelectNode}
                onToggleSelect={onToggleSelect}
                onRangeSelect={onRangeSelect}
                onSelectFile={onSelectFile}
                onContextMenu={onContextMenu}
              />
            ))}
          {(!node.children || node.children.length === 0) &&
            !isCreateParent && (
              <div
                className="text-[11px] text-zinc-600 py-0.5 select-none"
                style={{ paddingLeft: `${paddingLeft + 30}px` }}
              >
                empty folder
              </div>
            )}
        </div>
      )}
    </div>
  );
});

export default TreeNode;
