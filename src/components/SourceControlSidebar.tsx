import {
  ArrowDown,
  ArrowUp,
  Check,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { useState } from "react";
import type { GitFileStatus, GitStatusSummary } from "../types";

interface SourceControlSidebarProps {
  workspaceRoot: string | null;
  status: GitStatusSummary | null;
  onRefresh: () => void;
  onInitRepo: () => Promise<void>;
  onStageFile: (path: string) => Promise<void>;
  onUnstageFile: (path: string) => Promise<void>;
  onDiscardFile: (path: string) => Promise<void>;
  onCommit: (message: string) => Promise<void>;
  onPull: () => Promise<void>;
  onPush: () => Promise<void>;
  onInspectDiff: (path: string, staged: boolean) => Promise<void>;
}

function badgeColor(status: string): string {
  if (status === "M") return "text-[#E2C08D]";
  if (status === "U" || status === "A") return "text-[#4EC9B0]";
  if (status === "D") return "text-[#F14C4C]";
  return "text-[#9D9D9D]";
}

export function SourceControlSidebar({
  workspaceRoot,
  status,
  onRefresh,
  onInitRepo,
  onStageFile,
  onUnstageFile,
  onDiscardFile,
  onCommit,
  onPull,
  onPush,
  onInspectDiff,
}: SourceControlSidebarProps) {
  const [commitMsg, setCommitMsg] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleCommit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commitMsg.trim()) {
      setValidationError("Pesan commit tidak boleh kosong.");
      return;
    }
    setValidationError(null);
    setBusy(true);
    try {
      await onCommit(commitMsg.trim());
      setCommitMsg("");
    } catch (err) {
      setValidationError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const renderList = (title: string, items: GitFileStatus[], staged: boolean) => (
    <div className="mt-2">
      <div className="px-3 py-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.04em] text-[#9D9D9D]">
        <span>{title}</span>
        <span>{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="px-3 py-1 text-[12px] text-[#6E7681]">Tidak ada perubahan.</p>
      ) : (
        items.map((item) => (
          <div
            key={`${staged ? "s" : "c"}-${item.path}`}
            role="button"
            tabIndex={0}
            onClick={() => void onInspectDiff(item.path, staged)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void onInspectDiff(item.path, staged);
            }}
            className="group h-[24px] px-3 flex items-center justify-between gap-2 text-[12.5px] text-[#CCCCCC] hover:bg-[#2A2D2E] cursor-pointer"
          >
            <span className="truncate" title={item.path}>
              {item.path}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <div className="hidden group-hover:flex items-center gap-0.5">
                {staged ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void onUnstageFile(item.path);
                    }}
                    className="p-0.5 rounded hover:bg-[#37373D] text-[#CCCCCC] cursor-pointer"
                    title="Unstage"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void onDiscardFile(item.path);
                      }}
                      className="p-0.5 rounded hover:bg-[#37373D] text-[#9D9D9D] hover:text-[#F14C4C] cursor-pointer"
                      title="Discard Changes"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void onStageFile(item.path);
                      }}
                      className="p-0.5 rounded hover:bg-[#37373D] text-[#CCCCCC] cursor-pointer"
                      title="Stage Changes"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
              <span className={`text-[11px] font-semibold w-3 text-right ${badgeColor(item.status)}`}>
                {item.status}
              </span>
            </div>
          </div>
        ))
      )}
    </div>
  );

  return (
    <div className="h-full flex flex-col bg-[#181818]">
      <div className="h-[35px] px-3 border-b border-[#2B2B2B] flex items-center justify-between shrink-0">
        <span className="text-[11px] font-semibold tracking-[0.04em] uppercase text-[#9D9D9D]">
          Source Control
        </span>
        {workspaceRoot && (
          <button
            type="button"
            onClick={onRefresh}
            className="p-1 rounded text-[#9D9D9D] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] cursor-pointer"
            title="Segarkan Status Git"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {!workspaceRoot ? (
          <p className="px-3 py-2 text-[12px] text-[#9D9D9D]">
            Buka folder workspace terlebih dahulu untuk menggunakan Git GUI.
          </p>
        ) : !status?.isRepo ? (
          <div className="px-3 py-2 flex flex-col gap-2.5">
            <p className="text-[12px] text-[#9D9D9D]">
              Folder ini belum merupakan repositori Git.
            </p>
            <button
              type="button"
              onClick={() => void onInitRepo()}
              className="h-[28px] px-3 rounded bg-[#0078D4] text-[#E4E4E4] text-[12px] font-medium hover:bg-[#1A8AD4] active:bg-[#005FA3] cursor-pointer"
            >
              Inisialisasi Repositori
            </button>
          </div>
        ) : (
          <>
            <form onSubmit={handleCommit} className="px-3 flex flex-col gap-2">
              <textarea
                rows={2}
                value={commitMsg}
                onChange={(e) => {
                  setCommitMsg(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="Pesan commit (contoh: feat: tambah parser)"
                className={`w-full p-2 bg-[#252526] border rounded text-[12px] text-[#E4E4E4] placeholder-[#6E7681] resize-none focus:outline-none ${
                  validationError
                    ? "border-[#F14C4C]"
                    : "border-[#3C3C3C] focus:border-[#0078D4]"
                }`}
              />
              {validationError && (
                <p className="text-[11px] text-[#F14C4C]">{validationError}</p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="h-[28px] px-3 rounded bg-[#0078D4] text-[#E4E4E4] text-[12px] font-medium hover:bg-[#1A8AD4] active:bg-[#005FA3] disabled:bg-[#2B2B2B] disabled:text-[#6E7681] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Commit</span>
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => void onPull()}
                  className="h-[26px] px-2 rounded border border-[#2B2B2B] text-[12px] text-[#CCCCCC] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ArrowDown className="w-3 h-3" />
                  <span>Pull</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onPush()}
                  className="h-[26px] px-2 rounded border border-[#2B2B2B] text-[12px] text-[#CCCCCC] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ArrowUp className="w-3 h-3" />
                  <span>Push</span>
                </button>
              </div>
            </form>

            {renderList("Staged Changes", status.staged, true)}
            {renderList("Changes", status.changes, false)}
          </>
        )}
      </div>
    </div>
  );
}
