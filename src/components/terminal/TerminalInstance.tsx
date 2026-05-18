import { useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
// CSS imported globally in main.tsx — do NOT import again here
import { useTerminalStore, type TerminalType } from "../../store/useTerminalStore";

// ─── VS Code–style dark theme ─────────────────────────────────────────────────

const THEME = {
  background:          "#0d0d0d",
  foreground:          "#d4d4d4",
  cursor:              "#d4d4d4",
  cursorAccent:        "#0d0d0d",
  selectionBackground: "#264f78",
  black:               "#1e1e1e",
  red:                 "#f44747",
  green:               "#6a9955",
  yellow:              "#d7ba7d",
  blue:                "#569cd6",
  magenta:             "#c586c0",
  cyan:                "#4ec9b0",
  white:               "#d4d4d4",
  brightBlack:         "#808080",
  brightRed:           "#f44747",
  brightGreen:         "#b5cea8",
  brightYellow:        "#dcdcaa",
  brightBlue:          "#9cdcfe",
  brightMagenta:       "#c586c0",
  brightCyan:          "#4ec9b0",
  brightWhite:         "#ffffff",
};

const AGENT_COMMANDS: Partial<Record<TerminalType, string>> = {
  opencode: "opencode",
  claude:   "claude",
  gemini:   "gemini",
  kimi:     "kimi",
  kilo:     "kilo",
};

interface Props {
  id: string;
  wsId: string;
  terminalType: TerminalType;
  accentColor?: string;
  cwd: string | null;
  sessionId?: string;
  hasStarted: boolean;
}

export default function TerminalInstance({
  id,
  wsId,
  terminalType,
  accentColor,
  cwd,
  sessionId,
  hasStarted,
}: Props) {
  const markAsStarted = useTerminalStore((s) => s.markTerminalAsStarted);
  // containerRef: the element xterm.open() mounts into AND ResizeObserver watches.
  // It must be the SAME element — if we observe one div but xterm renders into
  // another, the measured size and the canvas size will diverge on every resize.
  const containerRef    = useRef<HTMLDivElement>(null);
  const termRef         = useRef<Terminal | null>(null);
  const fitRef          = useRef<FitAddon | null>(null);
  const rafRef          = useRef<number>(0);
  const dataQueue       = useRef<string[]>([]);
  const agentCmdSent    = useRef(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    agentCmdSent.current = false;
    let unlistenFn: (() => void) | null = null;
    let mounted = true; // guard: prevents orphaned listeners if effect re-runs

    // ── 1. Create xterm ───────────────────────────────────────────────────
    const term = new Terminal({
      fontFamily:       "'Cascadia Code', 'Fira Code', 'JetBrains Mono', 'Menlo', monospace",
      fontSize:         13,
      lineHeight:       1.3,
      cursorBlink:      true,
      cursorStyle:      "bar",
      scrollback:       10_000,
      convertEol:       false,   // PTY (ConPTY on Windows) already handles \n→\r\n.
                                 // Setting true here double-converts and corrupts
                                 // ANSI cursor-positioning sequences in TUI apps.
      allowProposedApi: true,
      theme: { ...THEME, cursor: accentColor ?? THEME.cursor },
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);

    // open() mounts xterm's DOM directly into containerRef.
    // containerRef is position:absolute inset-0 — so xterm fills the cell exactly.
    term.open(el);

    termRef.current = term;
    fitRef.current  = fitAddon;

    const agentCmd = AGENT_COMMANDS[terminalType] ?? null;

    // ── 2. Register listener BEFORE spawning ──────────────────────────────
    listen<string>(`terminal:data:${id}`, (event) => {
      dataQueue.current.push(event.payload);
    }).then((fn) => {
      // If the effect was cleaned up before this resolved, immediately unlisten
      // and do NOT spawn a PTY — prevents leaked listeners from double-echoing.
      if (!mounted) { fn(); return; }

      unlistenFn = fn;

      // ── 3. Fit THEN restore or spawn ──────────────────────────────────────
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!termRef.current) return;
        try { fitAddon.fit(); } catch { /* unmount race */ }
        term.focus();

        const cols = Math.max(term.cols, 1);
        const rows = Math.max(term.rows, 1);

        const spawnAndStartAgent = async () => {
          try {
            await invoke("spawn_terminal", { id, cwd: cwd ?? null, cols, rows });
            
            // Auto-inject agent command if needed
            if (agentCmd && !agentCmdSent.current) {
              agentCmdSent.current = true;
              
              let cmd = agentCmd;
              if (sessionId && sessionId.trim() !== "") {
                cmd += ` --session ${sessionId.trim()}`;
              }
              
              setTimeout(async () => {
                await invoke("write_to_pty", { id, data: cmd + "\r" }).catch(() => {});
                markAsStarted(wsId, id);
              }, 300);
            }
          } catch (err) {
            term.writeln(`\r\n\x1b[31m[thuta] spawn error: ${err}\x1b[0m\r\n`);
          }
        };

        const initializeTerminal = async () => {
          if (hasStarted) {
            try {
              // Attempt to fetch history from Rust
              const history = await invoke<string>("get_pty_buffer", { id });
              if (!mounted) return;
              if (history.length > 0) term.write(history);
              await invoke("resize_pty", { id, cols, rows });
            } catch (error) {
              // Rust threw an error (PTY_NOT_FOUND). This means the app was cold-booted!
              console.warn(`[thuta] PTY not found for ${id}, respawning...`);
              if (mounted) await spawnAndStartAgent();
            }
          } else {
            // First time creation or reset
            await spawnAndStartAgent();
          }
        };

        initializeTerminal();
      }));
    });

    // ── 4. User keystrokes → Rust ─────────────────────────────────────────
    const inputDispose = term.onData((data) => {
      invoke("write_to_pty", { id, data }).catch(() => {});
    });

    // ── 5. 60-FPS drain loop ──────────────────────────────────────────────
    // Write each PTY chunk individually to preserve packet boundaries.
    // Joining into one giant string can split escape sequences if convertEol
    // injected extra bytes — writing separately keeps the ANSI parser clean.
    const drainLoop = () => {
      if (dataQueue.current.length > 0) {
        const chunk = dataQueue.current.join("");
        dataQueue.current = [];
        if (termRef.current) {
          term.write(chunk);
        }
      }
      rafRef.current = requestAnimationFrame(drainLoop);
    };
    rafRef.current = requestAnimationFrame(drainLoop);

    // ── 6. PTY resize ← xterm onResize (guard 0) ─────────────────────────
    const resizeDispose = term.onResize(({ cols, rows }) => {
      if (cols > 0 && rows > 0) {
        invoke("resize_pty", { id, cols, rows }).catch(() => {});
      }
    });

    // ── 7. ResizeObserver on the SAME element xterm mounted into ──────────
    // Key fix: we observe `el` (the xterm container). FitAddon measures
    // el.clientWidth/clientHeight — it must be non-zero and match what the
    // browser laid out. Using a separate wrapper div breaks this measurement.
    let rafFit = 0;
    const ro = new ResizeObserver(() => {
      // Always cancel the previous pending fit to coalesce rapid resize events
      cancelAnimationFrame(rafFit);
      rafFit = requestAnimationFrame(() => {
        if (!termRef.current) return;
        try { fitAddon.fit(); } catch { /* unmount race */ }
      });
    });
    ro.observe(el);

    return () => {
      mounted = false;
      cancelAnimationFrame(rafRef.current);
      cancelAnimationFrame(rafFit);
      ro.disconnect();
      unlistenFn?.();
      inputDispose.dispose();
      resizeDispose.dispose();
      term.dispose();
      termRef.current   = null;
      fitRef.current    = null;
      dataQueue.current = [];
      // DO NOT invoke("kill_terminal") here!
      // The user wants terminals to run in the background when switching workspaces.
      // Explicit kill happens only via closeTerminal in useTerminalStore.
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (termRef.current && accentColor) {
      termRef.current.options.theme = { ...THEME, cursor: accentColor };
    }
  }, [accentColor]);

  return (
    /*
     * Layout contract:
     *   - flex-1 min-h-0 min-w-0: fills the CSS grid cell, shrinks properly
     *   - position: relative: establishes stacking context for the absolute xterm container
     *   - NO overflow-hidden: xterm manages its own viewport/scroll internally.
     *     Adding overflow-hidden clips xterm's .xterm-viewport and causes the
     *     "broken on resize" visual corruption.
     */
    <div className="flex-1 min-h-0 min-w-0 relative">
      {/*
       * containerRef is absolute inset-0 — it fills the parent exactly.
       * xterm.open() mounts into THIS div, and ResizeObserver also watches THIS div.
       * Both the measurement and the render target are the same element.
       */}
      <div
        ref={containerRef}
        onClick={() => termRef.current?.focus()}
        className="absolute inset-0 cursor-text"
      />
    </div>
  );
}
