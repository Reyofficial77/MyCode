import { AlertCircle, AlertTriangle, Check, GitBranch, X } from "lucide-react";
import { useState } from "react";

interface StatusBarProps {
  branch: string | null;
  branches: string[];
  errorCount: number;
  warningCount: number;
  cursorLine: number;
  cursorCol: number;
  language: string;
  prettierStatus: "ok" | "error" | "idle";
  onSwitchBranch: (branch: string, createNew: boolean) => Promise<void>;
  onClickPrettier: () => void;
}

export function StatusBar({
  branch,
  branches,
  errorCount,
  warningCount,
  cursorLine,
  cursorCol,
  language,
  prettierStatus,
  onSwitchBranch,
  onClickPrettier,
}: StatusBarProps) {
  const [branchMenuOpen, setBranchMenuOpen] = useState(false);
  const [newBranchName, setNewBranchName] = useState("");

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchName.trim()) return;
    await onSwitchBranch(newBranchName.trim(), true);
    setNewBranchName("");
    setBranchMenuOpen(false);
  };

  return (
    <footer className="relative h-[24px] w-full shrink-0 bg-[#181818] border-t border-[#2B2B2B] px-3 flex items-center justify-between text-[12px] text-[#9D9D9D]">
      {/* Left: Git Branch + Diagnostics */}
      <div className="flex items-center gap-3">
        {branch && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setBranchMenuOpen((o) => !o)}
              className="h-[22px] px-1.5 rounded hover:bg-[#2A2D2E] hover:text-[#E4E4E4] flex items-center gap-1 cursor-pointer"
              title="Ganti atau Buat Branch Git"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>{branch}</span>
            </button>

            {branchMenuOpen && (
              <div className="absolute bottom-[28px] left-0 w-[240px] bg-[#252526] border border-[#3C3C3C] rounded-[6px] shadow-[0_8px_24px_rgba(0,0,0,0.45)] p-2 z-50">
                <form onSubmit={handleCreateBranch} className="flex gap-1 mb-2">
                  <input
                    type="text"
                    value={newBranchName}
                    onChange={(e) => setNewBranchName(e.target.value)}
                    placeholder="Nama branch baru..."
                    className="flex-1 h-[24px] px-2 bg-[#1F1F1F] border border-[#3C3C3C] rounded text-[12px] text-[#E4E4E4] focus:border-[#0078D4] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-[24px] px-2 rounded bg-[#0078D4] text-[#E4E4E4] text-[11px] font-medium cursor-pointer"
                  >
                    Buat
                  </button>
                </form>
                <div className="max-h-[160px] overflow-y-auto flex flex-col">
                  {branches.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={async () => {
                        await onSwitchBranch(b, false);
                        setBranchMenuOpen(false);
                      }}
                      className={`px-2 py-1 text-left rounded text-[12px] hover:bg-[#2A2D2E] cursor-pointer ${
                        b === branch ? "text-[#0078D4] font-medium" : "text-[#CCCCCC]"
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-2">
          <span
            className={`flex items-center gap-1 ${
              errorCount > 0 ? "text-[#F14C4C]" : "text-[#9D9D9D]"
            }`}
          >
            <AlertCircle className="w-3.5 h-3.5" />
            {errorCount}
          </span>
          <span
            className={`flex items-center gap-1 ${
              warningCount > 0 ? "text-[#CCA700]" : "text-[#9D9D9D]"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            {warningCount}
          </span>
        </div>
      </div>

      {/* Right: Cursor, Encoding, Language, Prettier */}
      <div className="flex items-center gap-3">
        <span>
          Ln {cursorLine}, Col {cursorCol}
        </span>
        <span>UTF-8</span>
        <span className="text-[#CCCCCC]">{language}</span>
        <button
          type="button"
          onClick={onClickPrettier}
          className={`h-[22px] px-1.5 rounded hover:bg-[#2A2D2E] flex items-center gap-1 cursor-pointer ${
            prettierStatus === "error"
              ? "text-[#F14C4C]"
              : prettierStatus === "ok"
                ? "text-[#4EC9B0]"
                : "text-[#9D9D9D]"
          }`}
          title="Status Prettier (klik untuk membuka Output)"
        >
          {prettierStatus === "error" ? (
            <X className="w-3 h-3" />
          ) : (
            <Check className="w-3 h-3" />
          )}
          <span>Prettier</span>
        </button>
      </div>
    </footer>
  );
}
