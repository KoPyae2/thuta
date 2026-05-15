import { useCallback } from "react";
import { useWorkspaceStore } from "../../store/useWorkspaceStore";
import TreeNode, { InlineCreateInput } from "./TreeNode";

export default function FileTree() {
  const fileTree = useWorkspaceStore((s) => s.fileTree);
  const selectedNodePath = useWorkspaceStore((s) => s.selectedNodePath);
  const activeFilePath = useWorkspaceStore((s) => s.activeFilePath);
  const inlineCreateState = useWorkspaceStore((s) => s.inlineCreateState);
  const toggleFolder = useWorkspaceStore((s) => s.toggleFolder);
  const setSelectedNode = useWorkspaceStore((s) => s.setSelectedNode);
  const selectFile = useWorkspaceStore((s) => s.selectFile);
  const rootPath = useWorkspaceStore(
    (s) =>
      s.workspaces.find((w) => w.id === s.activeWorkspaceId)?.path ?? null
  );

  const handleToggleFolder = useCallback(
    (path: string) => {
      toggleFolder(path);
    },
    [toggleFolder]
  );

  const handleSelectNode = useCallback(
    (path: string) => {
      setSelectedNode(path);
    },
    [setSelectedNode]
  );

  const handleSelectFile = useCallback(
    (path: string) => {
      selectFile(path);
    },
    [selectFile]
  );

  if (fileTree.length === 0) {
    return (
      <div className="flex items-center justify-center py-8 text-xs text-zinc-600 select-none">
        No files
      </div>
    );
  }

  const showRootInline =
    inlineCreateState && inlineCreateState.parentPath === rootPath;

  return (
    <div className="py-1" role="tree">
      {showRootInline && (
        <InlineCreateInput type={inlineCreateState.type} depth={0} />
      )}
      {fileTree.map((node) => (
        <TreeNode
          key={node.path}
          node={node}
          depth={0}
          selectedNodePath={selectedNodePath}
          activeFilePath={activeFilePath}
          inlineCreateState={inlineCreateState}
          onToggleFolder={handleToggleFolder}
          onSelectNode={handleSelectNode}
          onSelectFile={handleSelectFile}
        />
      ))}
    </div>
  );
}
