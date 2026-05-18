import { useEffect } from "react";
import { useWorkspaceStore } from "../store/useWorkspaceStore";
import { useEditorStore } from "../store/useEditorStore";
import EditorTabs from "./editor/EditorTabs";
import CodeEditor from "./editor/CodeEditor";

function EditorPanel() {
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const workspaceActiveFile = useWorkspaceStore((s) => s.activeFilePath);
  const closeAll = useEditorStore((s) => s.closeAll);
  const openFile = useEditorStore((s) => s.openFile);

  useEffect(() => {
    closeAll();
  }, [activeWorkspaceId, closeAll]);

  useEffect(() => {
    if (workspaceActiveFile) {
      openFile(workspaceActiveFile);
    }
  }, [workspaceActiveFile, openFile]);

  return (
    <div className="h-full flex flex-col bg-zinc-950">
      <EditorTabs />
      <div className="flex-1 min-h-0">
        <CodeEditor />
      </div>
    </div>
  );
}

export default EditorPanel;
