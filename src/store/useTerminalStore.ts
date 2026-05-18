import { create } from "zustand";
import { persist } from "zustand/middleware";

// ─── Types ────────────────────────────────────────────────────────────────────

export type TerminalType =
  | "default"
  | "opencode"
  | "claude"
  | "gemini"
  | "kimi"
  | "kilo";

export interface TerminalEntry {
  id: string;
  type: TerminalType;
  title: string;      // display name — user-editable
  sessionId: string;  // user-defined session label
  color: string;      // accent color — user-editable, defaults to type color
  hasStarted: boolean; // true if startup command has been injected
}

export const MAX_TERMINALS = 9;

export const TERMINAL_LABELS: Record<TerminalType, string> = {
  default:  "Terminal",
  opencode: "OpenCode",
  claude:   "Claude",
  gemini:   "Gemini",
  kimi:     "Kimi",
  kilo:     "Kilo",
};

export const TERMINAL_COLORS: Record<TerminalType, string> = {
  default:  "#71717a",
  opencode: "#38bdf8",
  claude:   "#f97316",
  gemini:   "#4ade80",
  kimi:     "#a78bfa",
  kilo:     "#fb7185",
};

export const TERMINAL_TYPES = Object.keys(TERMINAL_LABELS) as TerminalType[];

// ─── Per-workspace slice ──────────────────────────────────────────────────────

export interface WorkspaceTerminalSlice {
  terminals: TerminalEntry[];
}

export const EMPTY_SLICE: WorkspaceTerminalSlice = {
  terminals: [],
};

function buildTitle(type: TerminalType, existing: TerminalEntry[]): string {
  const label = TERMINAL_LABELS[type];
  const count = existing.filter((t) => t.type === type).length;
  return count === 0 ? label : `${label} ${count + 1}`;
}

// ─── Store ────────────────────────────────────────────────────────────────────

export type TerminalUpdates = Partial<
  Pick<TerminalEntry, "title" | "sessionId" | "color">
>;

interface TerminalState {
  byWorkspace: Record<string, WorkspaceTerminalSlice>;

  addTerminal: (wsId: string, type: TerminalType) => void;
  closeTerminal: (wsId: string, id: string) => void;
  markTerminalAsStarted: (wsId: string, id: string) => void;
  updateTerminal: (wsId: string, id: string, updates: TerminalUpdates) => void;
}

export const useTerminalStore = create<TerminalState>()(
  persist(
    (set, get) => ({
      byWorkspace: {},

      addTerminal: (wsId, type) => {
        const slice = get().byWorkspace[wsId] ?? EMPTY_SLICE;
        if (slice.terminals.length >= MAX_TERMINALS) return;

        const id = crypto.randomUUID();
        const entry: TerminalEntry = {
          id,
          type,
          title: buildTitle(type, slice.terminals),
          sessionId: "",
          color: TERMINAL_COLORS[type],
          hasStarted: false,
        };

        set((state) => ({
          byWorkspace: {
            ...state.byWorkspace,
            [wsId]: {
              terminals: [...slice.terminals, entry],
            },
          },
        }));
      },

      closeTerminal: (wsId, id) => {
        const slice = get().byWorkspace[wsId];
        if (!slice) return;

        const remaining = slice.terminals.filter((t) => t.id !== id);

        set((state) => ({
          byWorkspace: {
            ...state.byWorkspace,
            [wsId]: { terminals: remaining },
          },
        }));
      },

      markTerminalAsStarted: (wsId, id) => {
        set((state) => {
          const slice = state.byWorkspace[wsId];
          if (!slice) return state;
          return {
            byWorkspace: {
              ...state.byWorkspace,
              [wsId]: {
                ...slice,
                terminals: slice.terminals.map((t) =>
                  t.id === id ? { ...t, hasStarted: true } : t
                ),
              },
            },
          };
        });
      },

      updateTerminal: (wsId, id, updates) => {
        set((state) => {
          const slice = state.byWorkspace[wsId];
          if (!slice) return state;
          return {
            byWorkspace: {
              ...state.byWorkspace,
              [wsId]: {
                ...slice,
                terminals: slice.terminals.map((t) =>
                  t.id === id ? { ...t, ...updates } : t
                ),
              },
            },
          };
        });
      },
    }),
    { name: "thuta-terminal-storage" }
  )
);
