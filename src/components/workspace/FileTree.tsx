import { useCallback, useMemo } from "react";
import { useWorkspaceStore, flattenVisibleTree } from "../../store/useWorkspaceStore";
import TreeNode, { InlineCreateInput } from "./TreeNode";
import ContextMenu from "./ContextMenu";

export default function FileTree() {
  const fileTree = useWorkspaceStore((s) => s.fileTree);
  const selectedNodePaths = useWorkspaceStore((s) => s.selectedNodePaths);
  const inlineState = useWorkspaceStore((s) => s.inlineState);
  const toggleFolder = useWorkspaceStore((s) => s.toggleFolder);
  const setSelectedNode = useWorkspaceStore((s) => s.setSelectedNode);
  const toggleSelectNode = useWorkspaceStore((s) => s.toggleSelectNode);
  const rangeSelectNode = useWorkspaceStore((s) => s.rangeSelectNode);
  const selectFile = useWorkspaceStore((s) => s.selectFile);
  const openContextMenu = useWorkspaceStore((s) => s.openContextMenu);
  const rootPath = useWorkspaceStore(
    (s) =>
      s.workspaces.find((w) => w.id === s.activeWorkspaceId)?.path?.replace(/\\/g, "/") ?? null
  );

  const flatNodes = useMemo(() => flattenVisibleTree(fileTree), [fileTree]);

  const handleToggleFolder = useCallback(
    (path: string) => { toggleFolder(path); },
    [toggleFolder]
  );

  const handleSelectNode = useCallback(
    (path: string) => { setSelectedNode(path); },
    [setSelectedNode]
  );

  const handleToggleSelect = useCallback(
    (path: string) => { toggleSelectNode(path); },
    [toggleSelectNode]
  );

  const handleRangeSelect = useCallback(
    (path: string, nodes: string[]) => { rangeSelectNode(path, nodes); },
    [rangeSelectNode]
  );

  const handleSelectFile = useCallback(
    (path: string) => { selectFile(path); },
    [selectFile]
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, path: string, isFolder: boolean) => {
      openContextMenu({ x: e.clientX, y: e.clientY, path, isFolder });
    },
    [openContextMenu]
  );

  if (fileTree.length === 0) {
    return (
      <div className="flex items-center justify-center py-8 text-xs text-zinc-600 select-none">
        No files
      </div>
    );
  }

  const isRootCreate =
    inlineState &&
    inlineState.type !== "rename" &&
    inlineState.targetPath === rootPath;

  return (
    <>
      <div className="py-1" role="tree">
        {isRootCreate && (
          <InlineCreateInput
            type={inlineState.type === "create_file" ? "file" : "folder"}
            depth={0}
          />
        )}
        {fileTree.map((node) => (
          <TreeNode
            key={node.path}
            node={node}
            depth={0}
            selectedNodePaths={selectedNodePaths}
            inlineState={inlineState}
            flatNodes={flatNodes}
            onToggleFolder={handleToggleFolder}
            onSelectNode={handleSelectNode}
            onToggleSelect={handleToggleSelect}
            onRangeSelect={handleRangeSelect}
            onSelectFile={handleSelectFile}
            onContextMenu={handleContextMenu}
          />
        ))}
      </div>
      <ContextMenu />
    </>
  );
}
