import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";

interface EditorTab {
  path: string;
  name: string;
}

interface PendingCloseDialog {
  path: string;
  name: string;
}

interface EditorState {
  openTabs: EditorTab[];
  activeFilePath: string | null;
  fileContents: Record<string, string>;
  unsavedChanges: Set<string>;
  pendingCloseDialog: PendingCloseDialog | null;

  openFile: (path: string) => Promise<void>;
  closeTab: (path: string) => void;
  closeOthers: (path: string) => void;
  closeAll: () => void;
  requestCloseTab: (path: string) => void;
  confirmCloseWithSave: () => Promise<void>;
  confirmCloseDiscard: () => void;
  cancelClose: () => void;
  updateFileContent: (path: string, newContent: string) => void;
  saveFile: (path: string) => Promise<void>;
}

export const useEditorStore = create<EditorState>()((set, get) => ({
  openTabs: [],
  activeFilePath: null,
  fileContents: {},
  unsavedChanges: new Set<string>(),
  pendingCloseDialog: null,

  openFile: async (path: string) => {
    const { openTabs, fileContents } = get();
    const name = path.split(/[\\/]/).pop() || path;
    const alreadyOpen = openTabs.some((t) => t.path === path);

    if (!alreadyOpen) {
      try {
        const content = await invoke<string>("read_file_content", { path });
        set({
          openTabs: [...openTabs, { path, name }],
          activeFilePath: path,
          fileContents: { ...fileContents, [path]: content },
        });
      } catch {
        set({
          openTabs: [...openTabs, { path, name }],
          activeFilePath: path,
          fileContents: { ...fileContents, [path]: "" },
        });
      }
    } else {
      set({ activeFilePath: path });
    }
  },

  closeTab: (path: string) => {
    const { openTabs, activeFilePath, fileContents, unsavedChanges } = get();
    const newTabs = openTabs.filter((t) => t.path !== path);

    const newContents = { ...fileContents };
    delete newContents[path];

    const newUnsaved = new Set(unsavedChanges);
    newUnsaved.delete(path);

    let newActive = activeFilePath;
    if (activeFilePath === path) {
      const idx = openTabs.findIndex((t) => t.path === path);
      if (newTabs.length > 0) {
        const prevIdx = Math.min(idx, newTabs.length - 1);
        newActive = newTabs[prevIdx]?.path ?? null;
      } else {
        newActive = null;
      }
    }

    set({
      openTabs: newTabs,
      activeFilePath: newActive,
      fileContents: newContents,
      unsavedChanges: newUnsaved,
    });
  },

  closeOthers: (path: string) => {
    const { openTabs, fileContents, unsavedChanges } = get();
    const newTabs = openTabs.filter((t) => t.path === path);

    const newContents: Record<string, string> = {};
    if (fileContents[path]) {
      newContents[path] = fileContents[path];
    }

    const newUnsaved = new Set<string>();
    if (unsavedChanges.has(path)) {
      newUnsaved.add(path);
    }

    set({
      openTabs: newTabs,
      activeFilePath: path,
      fileContents: newContents,
      unsavedChanges: newUnsaved,
    });
  },

  closeAll: () => {
    set({
      openTabs: [],
      activeFilePath: null,
      fileContents: {},
      unsavedChanges: new Set(),
    });
  },

  requestCloseTab: (path: string) => {
    const { unsavedChanges, openTabs } = get();
    if (unsavedChanges.has(path)) {
      const tab = openTabs.find((t) => t.path === path);
      set({ pendingCloseDialog: { path, name: tab?.name ?? path } });
    } else {
      get().closeTab(path);
    }
  },

  confirmCloseWithSave: async () => {
    const { pendingCloseDialog } = get();
    if (!pendingCloseDialog) return;
    await get().saveFile(pendingCloseDialog.path);
    get().closeTab(pendingCloseDialog.path);
    set({ pendingCloseDialog: null });
  },

  confirmCloseDiscard: () => {
    const { pendingCloseDialog } = get();
    if (!pendingCloseDialog) return;
    get().closeTab(pendingCloseDialog.path);
    set({ pendingCloseDialog: null });
  },

  cancelClose: () => {
    set({ pendingCloseDialog: null });
  },

  updateFileContent: (path: string, newContent: string) => {
    const { fileContents, unsavedChanges } = get();
    const newUnsaved = new Set(unsavedChanges);
    newUnsaved.add(path);
    set({
      fileContents: { ...fileContents, [path]: newContent },
      unsavedChanges: newUnsaved,
    });
  },

  saveFile: async (path: string) => {
    const { fileContents, unsavedChanges } = get();
    const content = fileContents[path];
    if (content === undefined) return;

    try {
      await invoke("write_file_content", { path, content });
      const newUnsaved = new Set(unsavedChanges);
      newUnsaved.delete(path);
      set({ unsavedChanges: newUnsaved });
    } catch {
      // save failed silently
    }
  },
}));
