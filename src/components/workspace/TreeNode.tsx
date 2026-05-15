import { memo, useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, File, Folder, FolderOpen } from "lucide-react";
import {
  useWorkspaceStore,
  type FileNode,
  type InlineCreateState,
} from "../../store/useWorkspaceStore";

interface TreeNodeProps {
  node: FileNode;
  depth: number;
  selectedNodePath: string | null;
  activeFilePath: string | null;
  inlineCreateState: InlineCreateState | null;
  onToggleFolder: (path: string) => void;
  onSelectNode: (path: string) => void;
  onSelectFile: (path: string) => void;
}

export function InlineCreateInput({
  type,
  depth,
}: {
  type: "file" | "folder";
  depth: number;
}) {
  const commitInlineCreate = useWorkspaceStore((s) => s.commitInlineCreate);
  const cancelInlineCreate = useWorkspaceStore((s) => s.cancelInlineCreate);

  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [committing, setCommitting] = useState(false);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && value.trim() && !committing) {
      setCommitting(true);
      commitInlineCreate(value.trim());
    } else if (e.key === "Escape") {
      cancelInlineCreate();
    }
  };

  const handleBlur = () => {
    if (!committing) {
      cancelInlineCreate();
    }
  };

  const paddingLeft = depth * 16 + 8;

  return (
    <div
      className="flex items-center h-7"
      style={{ paddingLeft: `${paddingLeft}px` }}
    >
      {type === "file" ? (
        <File
          size={16}
          className="mr-1.5 text-zinc-500 shrink-0"
          strokeWidth={1.5}
        />
      ) : (
        <FolderOpen
          size={16}
          className="mr-1.5 text-amber-400/80 shrink-0"
          strokeWidth={1.5}
        />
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

const TreeNode = memo(function TreeNode({
  node,
  depth,
  selectedNodePath,
  activeFilePath,
  inlineCreateState,
  onToggleFolder,
  onSelectNode,
  onSelectFile,
}: TreeNodeProps) {
  const handleClick = useCallback(() => {
    onSelectNode(node.path);
    if (node.isDir) {
      onToggleFolder(node.path);
    } else {
      onSelectFile(node.path);
    }
  }, [node.isDir, node.path, onSelectNode, onToggleFolder, onSelectFile]);

  const isSelected = selectedNodePath === node.path;
  const isActive = activeFilePath === node.path;
  const paddingLeft = depth * 16 + 8;

  return (
    <div>
      <div
        className={`flex items-center h-7 cursor-pointer text-sm select-none ${
          isSelected
            ? "bg-blue-900/40 text-white"
            : isActive
              ? "bg-zinc-700 text-white"
              : "text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-200"
        }`}
        style={{ paddingLeft: `${paddingLeft}px` }}
        onClick={handleClick}
        role="treeitem"
        aria-expanded={node.isDir ? node.expanded : undefined}
        aria-selected={isSelected || isActive}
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
          node.expanded ? (
            <FolderOpen
              size={16}
              className="mr-1.5 text-amber-400/80 shrink-0"
              strokeWidth={1.5}
            />
          ) : (
            <Folder
              size={16}
              className="mr-1.5 text-amber-400/80 shrink-0"
              strokeWidth={1.5}
            />
          )
        ) : (
          <File
            size={16}
            className="mr-1.5 text-zinc-500 shrink-0"
            strokeWidth={1.5}
          />
        )}
        <span className="truncate">{node.name}</span>
      </div>

      {node.isDir && node.expanded && (
        <div>
          {inlineCreateState?.parentPath === node.path && (
            <InlineCreateInput
              type={inlineCreateState.type}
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
                selectedNodePath={selectedNodePath}
                activeFilePath={activeFilePath}
                inlineCreateState={inlineCreateState}
                onToggleFolder={onToggleFolder}
                onSelectNode={onSelectNode}
                onSelectFile={onSelectFile}
              />
            ))}
          {(!node.children || node.children.length === 0) &&
            inlineCreateState?.parentPath !== node.path && (
              <div
                className="text-xs text-zinc-600 py-0.5 select-none italic"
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
