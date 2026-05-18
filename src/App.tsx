import { useEffect } from "react";
import { Group, Panel } from "react-resizable-panels";
import WorkspacePanel from "./components/WorkspacePanel";
import EditorPanel from "./components/EditorPanel";
import TerminalPanel from "./components/TerminalPanel";
import { useWorkspaceStore } from "./store/useWorkspaceStore";

function App() {
  const initFsWatcher = useWorkspaceStore((s) => s.initFsWatcher);

  useEffect(() => {
    initFsWatcher();
  }, [initFsWatcher]);

  return (
    <div className="flex flex-col h-screen">
      <Group orientation="horizontal" className="flex-1">
        <Panel defaultSize="20%" minSize="15%">
          <WorkspacePanel />
        </Panel>
        <Panel defaultSize="50%" minSize="30%">
          <EditorPanel />
        </Panel>
        <Panel defaultSize="30%" minSize="20%">
          <TerminalPanel />
        </Panel>
      </Group>
    </div>
  );
}

export default App;
