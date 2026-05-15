import { Group, Panel } from "react-resizable-panels";
import WorkspacePanel from "./components/WorkspacePanel";
import EditorPanel from "./components/EditorPanel";
import TerminalPanel from "./components/TerminalPanel";

function App() {
  return (
    <div className="flex flex-col h-screen">
      <Group orientation="horizontal" className="flex-1">
        <Panel defaultSize="20%" minSize="15%">
          <WorkspacePanel />
        </Panel>
        {/* <Separator className="w-1 bg-zinc-700 hover:bg-blue-500 transition-colors" /> */}
        <Panel defaultSize="50%" minSize="30%">
          <EditorPanel />
        </Panel>
        {/* <Separator className="w-1 bg-zinc-700 hover:bg-blue-500 transition-colors" /> */}
        <Panel defaultSize="30%" minSize="20%">
          <TerminalPanel />
        </Panel>
      </Group>
    </div>
  );
}

export default App;
