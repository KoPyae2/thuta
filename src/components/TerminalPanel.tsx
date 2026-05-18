import { useRef, useState, useEffect, useCallback } from "react";
import { Plus, X, ChevronDown, Terminal, MoreVertical, Trash2 } from "lucide-react";
import {
  useTerminalStore,
  TERMINAL_LABELS,
  TERMINAL_COLORS,
  TERMINAL_TYPES,
  MAX_TERMINALS,
  EMPTY_SLICE,
  type TerminalType,
  type TerminalEntry,
} from "../store/useTerminalStore";
import { useWorkspaceStore } from "../store/useWorkspaceStore";
import TerminalInstance from "./terminal/TerminalInstance";

// ─── Icon ─────────────────────────────────────────────────────────────────────

const ICON_PATH: Partial<Record<TerminalType, string>> = {
  opencode: "/icons/opencode.png",
  claude:   "/icons/claude.png",
  gemini:   "/icons/gemini.png",
  kimi:     "/icons/kimi.png",
  kilo:     "/icons/kilo.png",
};

function AgentIcon({ type, size = 16 }: { type: TerminalType; size?: number }) {
  const src = ICON_PATH[type];
  if (src) {
    return (
      <img
        src={src}
        alt={TERMINAL_LABELS[type]}
        style={{ width: size, height: size }}
        className="object-contain shrink-0"
        draggable={false}
      />
    );
  }
  return <Terminal size={size} strokeWidth={1.4} className="shrink-0 text-zinc-500" />;
}

// ─── Colour palette for quick picks ──────────────────────────────────────────

const PRESET_COLORS = [
  "#71717a", "#f87171", "#fb923c", "#fbbf24", "#a3e635",
  "#34d399", "#22d3ee", "#38bdf8", "#818cf8", "#e879f9",
  "#f472b6", "#ffffff",
];

// ─── Settings dialog ──────────────────────────────────────────────────────────

function SettingsDialog({
  terminal,
  wsId,
  onClose,
}: {
  terminal: TerminalEntry;
  wsId: string;
  onClose: () => void;
}) {
  const updateTerminal = useTerminalStore((s) => s.updateTerminal);
  const closeTerminal  = useTerminalStore((s) => s.closeTerminal);

  const [name,      setName]      = useState(terminal.title);
  const [sessionId, setSessionId] = useState(terminal.sessionId);
  const [color,     setColor]     = useState(terminal.color);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSave = () => {
    updateTerminal(wsId, terminal.id, {
      title: name.trim() || TERMINAL_LABELS[terminal.type],
      sessionId: sessionId.trim(),
      color,
    });
    onClose();
  };

  const handleDelete = () => {
    closeTerminal(wsId, terminal.id);
    import("@tauri-apps/api/core").then(({ invoke }) => {
      invoke("kill_terminal", { id: terminal.id }).catch(() => {});
    });
    onClose();
  };

  return (
    // Backdrop
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Card */}
      <div className="w-80 rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl overflow-hidden">
        {/* Dialog header */}
        <div
          className="flex items-center justify-between px-4 py-3 border-b border-zinc-800"
          style={{ borderTopColor: color, borderTopWidth: 3 }}
        >
          <div className="flex items-center gap-2">
            <AgentIcon type={terminal.type} size={15} />
            <span className="text-sm font-semibold text-zinc-200">
              Terminal Settings
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-600 hover:text-zinc-300 transition-colors"
          >
            <X size={15} strokeWidth={2} />
          </button>
        </div>

        {/* Body */}
        <div className="px-4 py-4 flex flex-col gap-4">
          {/* Name */}
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] text-zinc-500 font-medium uppercase tracking-wider">
              Name
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={TERMINAL_LABELS[terminal.type]}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-md px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-zinc-500 transition-colors"
            />
          </label>

          {/* Session ID */}
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] text-zinc-500 font-medium uppercase tracking-wider">
              Session ID
            </span>
            <input
              type="text"
              value={sessionId}
              onChange={(e) => setSessionId(e.target.value)}
              placeholder="e.g. main, dev, prod…"
              className="w-full bg-zinc-800 border border-zinc-700 rounded-md px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-zinc-500 transition-colors font-mono"
            />
          </label>

          {/* Colour picker */}
          <div className="flex flex-col gap-2">
            <span className="text-[11px] text-zinc-500 font-medium uppercase tracking-wider">
              Accent Colour
            </span>

            {/* Preset swatches */}
            <div className="flex flex-wrap gap-2">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  title={c}
                  className="w-6 h-6 rounded-full border-2 transition-transform hover:scale-110"
                  style={{
                    backgroundColor: c,
                    borderColor: color === c ? "#ffffff" : "transparent",
                    outline: color === c ? `2px solid ${c}` : "none",
                    outlineOffset: 2,
                  }}
                />
              ))}

              {/* Custom colour via native picker */}
              <label
                title="Custom colour"
                className="w-6 h-6 rounded-full border-2 border-dashed border-zinc-600 hover:border-zinc-400 flex items-center justify-center cursor-pointer transition-colors overflow-hidden"
              >
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="opacity-0 absolute w-0 h-0"
                />
                <span className="text-[10px] text-zinc-500 leading-none">+</span>
              </label>
            </div>

            {/* Preview */}
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-lg border border-zinc-800 bg-zinc-950"
            >
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: color }}
              />
              <span
                className="text-xs font-semibold"
                style={{ color }}
              >
                {name.trim() || TERMINAL_LABELS[terminal.type]}
              </span>
              <span className="text-[10px] text-zinc-700 font-mono ml-auto">
                {color}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-zinc-800 bg-zinc-950/50">
          <button
            onClick={handleDelete}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-red-400 hover:text-red-300 hover:bg-red-950/40 rounded-md border border-red-900/40 hover:border-red-800 transition-colors"
          >
            <Trash2 size={12} strokeWidth={2} />
            Delete
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-xs text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 rounded-md transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-1.5 text-xs font-medium text-zinc-900 rounded-md transition-colors"
              style={{ backgroundColor: color }}
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Grid ─────────────────────────────────────────────────────────────────────

function getGrid(count: number): { cols: number; rows: number } {
  if (count <= 1) return { cols: 1, rows: 1 };
  if (count === 2) return { cols: 2, rows: 1 };
  if (count <= 4) return { cols: 2, rows: 2 };
  if (count <= 6) return { cols: 3, rows: 2 };
  return { cols: 3, rows: 3 };
}

// ─── Add dropdown ─────────────────────────────────────────────────────────────

function AddDropdown({ wsId }: { wsId: string }) {
  const [open, setOpen] = useState(false);
  const terminals   = useTerminalStore((s) => (s.byWorkspace[wsId] ?? EMPTY_SLICE).terminals);
  const addTerminal = useTerminalStore((s) => s.addTerminal);
  const ref  = useRef<HTMLDivElement>(null);
  const atMax = terminals.length >= MAX_TERMINALS;

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, close]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => !atMax && setOpen((v) => !v)}
        disabled={atMax}
        title={atMax ? `Max ${MAX_TERMINALS} terminals` : "New terminal"}
        className={[
          "flex items-center gap-0.5 h-7 px-2 rounded text-xs transition-colors select-none",
          atMax
            ? "text-zinc-700 cursor-not-allowed"
            : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-700 cursor-pointer",
        ].join(" ")}
      >
        <Plus size={14} strokeWidth={2} />
        <ChevronDown size={10} strokeWidth={2} className="opacity-50" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 z-50 w-44 rounded-md border border-zinc-700 bg-zinc-900 shadow-2xl py-1 overflow-hidden">
          <p className="px-3 py-1.5 text-[10px] text-zinc-600 uppercase tracking-wider font-medium select-none">
            Choose terminal
          </p>
          {TERMINAL_TYPES.map((type) => (
            <button
              key={type}
              onClick={() => { addTerminal(wsId, type); close(); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-700 hover:text-zinc-100 transition-colors text-left"
            >
              <AgentIcon type={type} size={14} />
              <span>{TERMINAL_LABELS[type]}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Panel header ─────────────────────────────────────────────────────────────

function PanelHeader({ wsId }: { wsId: string }) {
  const count = useTerminalStore(
    (s) => (s.byWorkspace[wsId] ?? EMPTY_SLICE).terminals.length
  );
  return (
    <div className="flex items-center justify-between h-8 px-3 border-b border-zinc-800 bg-zinc-900 shrink-0">
      <span className="text-[10px] text-zinc-600 font-medium select-none uppercase tracking-wider">
        Terminal
        {count > 0 && <span className="ml-1 text-zinc-700">{count}/{MAX_TERMINALS}</span>}
      </span>
      <AddDropdown wsId={wsId} />
    </div>
  );
}

// ─── Individual pane ──────────────────────────────────────────────────────────

function Pane({ terminal, wsId, workspacePath }: {
  terminal: TerminalEntry;
  wsId: string;
  workspacePath: string | null;
}) {
  const [showSettings, setShowSettings] = useState(false);

  return (
    <>
      <div className="min-w-0 min-h-0 overflow-hidden flex flex-col bg-black border border-zinc-800/60">
        {/* Pane header */}
        <div
          className="flex items-center justify-between px-2.5 shrink-0 border-b border-zinc-800"
          style={{ borderTopColor: terminal.color, borderTopWidth: 2, height: 30 }}
        >
          <div className="flex items-center gap-2 min-w-0 overflow-hidden">
            <AgentIcon type={terminal.type} size={13} />
            <span
              className="text-[11px] font-semibold shrink-0"
              style={{ color: terminal.color }}
            >
              {terminal.title}
            </span>
            {/* Session Status Indicator */}
            <div
              className="flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-zinc-900/50 border border-zinc-800/50 ml-1 shrink-0"
              title={terminal.sessionId ? `Session: ${terminal.sessionId}` : "No session configured"}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: terminal.sessionId ? "#10b981" : "#52525b" }}
              />
              <span className="text-[10px] text-zinc-500 font-mono truncate max-w-[80px]">
                {terminal.sessionId ? `#${terminal.sessionId}` : "no session"}
              </span>
            </div>

            <span className="text-[10px] text-zinc-800 font-mono truncate ml-auto">
              {terminal.id.slice(0, 8)}
            </span>
          </div>

          {/* Menu button → opens settings dialog */}
          <button
            onClick={() => setShowSettings(true)}
            title="Terminal settings"
            className="ml-1 w-5 h-5 flex items-center justify-center rounded text-zinc-700 hover:text-zinc-300 hover:bg-zinc-800 transition-colors shrink-0"
          >
            <MoreVertical size={12} strokeWidth={2} />
          </button>
        </div>

        {/* Live xterm.js instance */}
        <TerminalInstance
          id={terminal.id}
          wsId={wsId}
          terminalType={terminal.type}
          accentColor={terminal.color}
          cwd={workspacePath}
          sessionId={terminal.sessionId}
          hasStarted={terminal.hasStarted}
        />
      </div>

      {/* Settings dialog portal */}
      {showSettings && (
        <SettingsDialog
          terminal={terminal}
          wsId={wsId}
          onClose={() => setShowSettings(false)}
        />
      )}
    </>
  );
}

// ─── Empty / no-workspace states ──────────────────────────────────────────────

function EmptyState({ wsId }: { wsId: string }) {
  const add = useTerminalStore((s) => s.addTerminal);
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-3 select-none">
      <Terminal size={26} strokeWidth={1} className="text-zinc-800" />
      <p className="text-[11px] text-zinc-600">No terminal open</p>
      <button
        onClick={() => add(wsId, "default")}
        className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] rounded border border-zinc-700 text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
      >
        <Plus size={11} strokeWidth={2} />
        New Terminal
      </button>
    </div>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────

export default function TerminalPanel() {
  const wsId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const workspacePath = useWorkspaceStore((s) => {
    if (!s.activeWorkspaceId) return null;
    return s.workspaces.find((w) => w.id === s.activeWorkspaceId)?.path ?? null;
  });
  const slice = useTerminalStore(
    (s) => s.byWorkspace[wsId ?? ""] ?? EMPTY_SLICE
  );

  const { terminals } = slice;
  const { cols, rows } = getGrid(terminals.length);

  if (!wsId) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-2 bg-zinc-950 select-none">
        <Terminal size={24} strokeWidth={1} className="text-zinc-800" />
        <p className="text-[11px] text-zinc-700">Open a workspace first</p>
      </div>
    );
  }

  return (
    <div className="h-full w-full flex flex-col bg-zinc-950 min-w-0 min-h-0 overflow-hidden">
      <PanelHeader wsId={wsId} />

      {terminals.length === 0 ? (
        <EmptyState wsId={wsId} />
      ) : (
        <div
          key={wsId}
          className="flex-1 min-h-0 min-w-0 overflow-hidden"
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          }}
        >
          {terminals.map((t) => (
            <Pane key={t.id} terminal={t} wsId={wsId} workspacePath={workspacePath} />
          ))}
        </div>
      )}
    </div>
  );
}
