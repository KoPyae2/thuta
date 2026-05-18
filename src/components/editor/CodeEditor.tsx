import { useCallback } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import { useEditorStore } from "../../store/useEditorStore";

export default function CodeEditor() {
  const activeFilePath = useEditorStore((s) => s.activeFilePath);
  const fileContents = useEditorStore((s) => s.fileContents);
  const updateFileContent = useEditorStore((s) => s.updateFileContent);

  const content = activeFilePath ? (fileContents[activeFilePath] ?? "") : "";

  const handleEditorDidMount: OnMount = useCallback((editor, monaco) => {
    editor.addAction({
      id: "save-file",
      label: "Save File",
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS],
      run: () => {
        const { activeFilePath, saveFile } = useEditorStore.getState();
        if (activeFilePath) {
          saveFile(activeFilePath);
        }
      },
    });
  }, []);

  const handleChange = useCallback(
    (value: string | undefined) => {
      if (activeFilePath && value !== undefined) {
        updateFileContent(activeFilePath, value);
      }
    },
    [activeFilePath, updateFileContent]
  );

  if (!activeFilePath) {
    return (
      <div className="h-full bg-zinc-950 flex flex-col items-center justify-center gap-3 select-none">
        <span className="text-5xl font-light text-zinc-800 tracking-wider">
          Thuta
        </span>
        <span className="text-xs text-zinc-600">
          Open a file from the Explorer to start editing
        </span>
      </div>
    );
  }

  return (
    <Editor
      key={activeFilePath}
      theme="vs-dark"
      value={content}
      onChange={handleChange}
      onMount={handleEditorDidMount}
      loading={
        <div className="h-full bg-zinc-950 flex items-center justify-center">
          <span className="text-xs text-zinc-600">Loading editor...</span>
        </div>
      }
      options={{
        minimap: { enabled: true },
        fontSize: 14,
        fontFamily:
          "'Cascadia Code', 'Fira Code', 'JetBrains Mono', Consolas, monospace",
        lineNumbers: "on",
        scrollBeyondLastLine: false,
        automaticLayout: true,
        wordWrap: "off",
        renderWhitespace: "selection",
        tabSize: 2,
        bracketPairColorization: { enabled: true },
        guides: { bracketPairs: true },
        smoothScrolling: true,
        cursorBlinking: "smooth",
        cursorSmoothCaretAnimation: "on",
        padding: { top: 16 },
      }}
    />
  );
}
