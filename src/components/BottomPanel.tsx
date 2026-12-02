import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import { RotateCw, Trash2, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { ipc, isTauriEnv } from "../lib/ipc";
import type { OutputLogEvent } from "../types";

export type BottomTab = "terminal" | "output";

interface BottomPanelProps {
  activeTab: BottomTab;
  workspaceRoot: string | null;
  outputLogs: OutputLogEvent[];
  onSelectTab: (tab: BottomTab) => void;
  onClearOutput: () => void;
  onClose: () => void;
}

export function BottomPanel({
  activeTab,
  workspaceRoot,
  outputLogs,
  onSelectTab,
  onClearOutput,
  onClose,
}: BottomPanelProps) {
  const termHostRef = useRef<HTMLDivElement | null>(null);
  const xtermRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const outputEndRef = useRef<HTMLDivElement | null>(null);

  const startPtySession = async () => {
    const term = xtermRef.current;
    const fit = fitAddonRef.current;
    if (!term || !fit) return;
    fit.fit();
    if (isTauriEnv()) {
      try {
        await ipc.startTerminal(workspaceRoot, term.cols || 80, term.rows || 14);
      } catch (err) {
        term.writeln(`\r\n[MyCode] Gagal memulai PowerShell: ${String(err)}`);
      }
    } else {
      term.writeln("PS MyCode> Terminal PowerShell aktif saat dijalankan via Tauri desktop.");
    }
  };

  useEffect(() => {
    if (!termHostRef.current) return;

    const term = new Terminal({
      fontFamily: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace",
      fontSize: 13,
      lineHeight: 1.4,
      cursorBlink: false,
      theme: {
        background: "#1F1F1F",
        foreground: "#CCCCCC",
        cursor: "#E4E4E4",
        selectionBackground: "rgba(0, 120, 212, 0.35)",
        red: "#F14C4C",
        green: "#4EC9B0",
        yellow: "#CCA700",
        blue: "#569CD6",
        magenta: "#C586C0",
        cyan: "#4EC9B0",
      },
    });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(termHostRef.current);
    fitAddon.fit();

    xtermRef.current = term;
    fitAddonRef.current = fitAddon;

    const dataDisp = term.onData((data) => {
      if (isTauriEnv()) {
        void ipc.writeTerminal(data);
      }
    });

    let unlisten: (() => void) | undefined;
    if (isTauriEnv()) {
      void ipc.onPtyOutput((chunk) => {
        term.write(chunk);
      }).then((fn) => {
        unlisten = fn;
      });
    }

    const observer = new ResizeObserver(() => {
      fitAddon.fit();
      if (isTauriEnv() && term.cols > 0 && term.rows > 0) {
        void ipc.resizeTerminal(term.cols, term.rows);
      }
    });
    observer.observe(termHostRef.current);

    void startPtySession();

    return () => {
      observer.disconnect();
      dataDisp.dispose();
      if (unlisten) unlisten();
      term.dispose();
      xtermRef.current = null;
      fitAddonRef.current = null;
    };
  }, [workspaceRoot]);

  useEffect(() => {
    if (activeTab === "terminal" && fitAddonRef.current && xtermRef.current) {
      fitAddonRef.current.fit();
      xtermRef.current.focus();
    }
  }, [activeTab]);

  useEffect(() => {
    outputEndRef.current?.scrollIntoView();
  }, [outputLogs.length]);

  return (
    <section
      aria-label="Terminal and Output"
      className="h-full w-full flex flex-col bg-[#1F1F1F] border-t border-[#2B2B2B] overflow-hidden"
    >
      {/* Panel Header */}
      <div className="h-[32px] px-3 bg-[#181818] border-b border-[#2B2B2B] flex items-center justify-between shrink-0">
        <div role="tablist" className="flex items-center gap-4 h-full">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "terminal"}
            onClick={() => onSelectTab("terminal")}
            className={`h-full text-[11px] font-semibold uppercase tracking-[0.04em] border-b-2 cursor-pointer ${
              activeTab === "terminal"
                ? "text-[#E4E4E4] border-[#0078D4]"
                : "text-[#9D9D9D] border-transparent hover:text-[#CCCCCC]"
            }`}
          >
            Terminal (PowerShell)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "output"}
            onClick={() => onSelectTab("output")}
            className={`h-full text-[11px] font-semibold uppercase tracking-[0.04em] border-b-2 cursor-pointer ${
              activeTab === "output"
                ? "text-[#E4E4E4] border-[#0078D4]"
                : "text-[#9D9D9D] border-transparent hover:text-[#CCCCCC]"
            }`}
          >
            Output
          </button>
        </div>

        <div className="flex items-center gap-1">
          {activeTab === "terminal" ? (
            <>
              <button
                type="button"
                onClick={() => xtermRef.current?.clear()}
                className="p-1 rounded text-[#9D9D9D] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] cursor-pointer"
                title="Bersihkan Terminal"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  xtermRef.current?.clear();
                  void startPtySession();
                }}
                className="p-1 rounded text-[#9D9D9D] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] cursor-pointer"
                title="Restart PowerShell"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClearOutput}
              className="p-1 rounded text-[#9D9D9D] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] cursor-pointer"
              title="Bersihkan Output"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-[#9D9D9D] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] cursor-pointer"
            title="Tutup Panel Bawah (Ctrl+`)"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Terminal Body (kept mounted so PowerShell session persists across tab switches) */}
      <div
        ref={termHostRef}
        className={`flex-1 min-h-0 p-2 bg-[#1F1F1F] overflow-hidden ${
          activeTab === "terminal" ? "block" : "hidden"
        }`}
      />

      {/* Output Body */}
      {activeTab === "output" && (
        <div className="flex-1 min-h-0 overflow-y-auto p-3 font-mono text-[12.5px] leading-[19px] select-text">
          {outputLogs.length === 0 ? (
            <p className="text-[#6E7681]">
              Belum ada output. Jalankan kode (F5) atau format dokumen dengan Prettier.
            </p>
          ) : (
            outputLogs.map((entry, idx) => (
              <pre
                key={idx}
                className={`m-0 whitespace-pre-wrap break-words ${
                  entry.stream === "stderr"
                    ? "text-[#F14C4C]"
                    : entry.stream === "system"
                      ? "text-[#4EC9B0]"
                      : "text-[#CCCCCC]"
                }`}
              >
                {entry.text}
              </pre>
            ))
          )}
          <div ref={outputEndRef} />
        </div>
      )}
    </section>
  );
}
