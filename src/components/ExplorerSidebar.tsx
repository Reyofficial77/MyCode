import {
  ChevronDown,
  ChevronRight,
  File,
  FilePlus,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import type { FileEntry, GitFileStatus } from "../types";

interface ExplorerSidebarProps {
  workspaceRoot: string | null;
  entries: FileEntry[];
  activeFilePath: string | null;
  gitStatusMap: Record<string, GitFileStatus>;
  onOpenFolder: () => void;
  onSelectFile: (path: string, name: string) => void;
  onRefresh: () => void;
  onCreateEntry: (parentDir: string, name: string, isDir: boolean) => Promise<void>;
  onRenameEntry: (oldPath: string, newName: string) => Promise<void>;
  onDeleteEntry: (targetPath: string, name: string) => Promise<void>;
}

function getGitBadgeColor(status?: string): string {
  if (status === "M") return "text-[#E2C08D]";
  if (status === "U" || status === "A") return "text-[#4EC9B0]";
  if (status === "D") return "text-[#F14C4C]";
  return "text-[#9D9D9D]";
}

export function ExplorerSidebar({
  workspaceRoot,
  entries,
  activeFilePath,
  gitStatusMap,
  onOpenFolder,
  onSelectFile,
  onRefresh,
  onCreateEntry,
  onRenameEntry,
  onDeleteEntry,
}: ExplorerSidebarProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [creating, setCreating] = useState<{ parentDir: string; isDir: boolean } | null>(
    null
  );
  const [newEntryName, setNewEntryName] = useState("");
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const toggleDir = (path: string) => {
    setExpanded((prev) => ({ ...prev, [path]: !prev[path] }));
  };

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creating) return;
    setErrorMsg(null);
    try {
      await onCreateEntry(creating.parentDir, newEntryName, creating.isDir);
      setCreating(null);
      setNewEntryName("");
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleSubmitRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingPath) return;
    setErrorMsg(null);
    try {
      await onRenameEntry(renamingPath, renameValue);
      setRenamingPath(null);
      setRenameValue("");
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const getRelativeStatus = (fullPath: string): string | undefined => {
    if (!workspaceRoot) return undefined;
    const normalizedRoot = workspaceRoot.replace(/\\/g, "/").replace(/\/$/, "");
    const normalizedPath = fullPath.replace(/\\/g, "/");
    const rel = normalizedPath.startsWith(normalizedRoot + "/")
      ? normalizedPath.slice(normalizedRoot.length + 1)
      : normalizedPath;
    return gitStatusMap[rel]?.status;
  };

  const renderTree = (items: FileEntry[], depth: number) =>
    items.map((item) => {
      const isExpanded = !!expanded[item.path];
      const isSelected = activeFilePath === item.path;
      const gitBadge = !item.isDir ? getRelativeStatus(item.path) : undefined;

      if (renamingPath === item.path) {
        return (
          <form
            key={item.path}
            onSubmit={handleSubmitRename}
            style={{ paddingLeft: `${depth * 12 + 8}px` }}
            className="pr-2 py-0.5"
          >
            <input
              type="text"
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={() => setRenamingPath(null)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setRenamingPath(null);
              }}
              className="w-full h-[22px] px-1.5 bg-[#252526] border border-[#0078D4] rounded text-[12px] text-[#E4E4E4] focus:outline-none"
            />
          </form>
        );
      }

      return (
        <div key={item.path}>
          <div
            role="button"
            tabIndex={0}
            style={{ paddingLeft: `${depth * 12 + 8}px` }}
            onClick={() =>
              item.isDir ? toggleDir(item.path) : onSelectFile(item.path, item.name)
            }
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                item.isDir ? toggleDir(item.path) : onSelectFile(item.path, item.name);
              }
            }}
            className={`group h-[24px] pr-2 flex items-center justify-between gap-1 text-[13px] cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#0078D4] focus-visible:outline-offset-[-1px] ${
              isSelected
                ? "bg-[#37373D] text-[#E4E4E4]"
                : "text-[#CCCCCC] hover:bg-[#2A2D2E]"
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {item.isDir ? (
                <>
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[#9D9D9D]" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#9D9D9D]" />
                  )}
                  {isExpanded ? (
                    <FolderOpen className="w-3.5 h-3.5 shrink-0 text-[#9D9D9D]" />
                  ) : (
                    <Folder className="w-3.5 h-3.5 shrink-0 text-[#9D9D9D]" />
                  )}
                </>
              ) : (
                <>
                  <span className="w-3.5 shrink-0" />
                  <File className="w-3.5 h-3.5 shrink-0 text-[#9D9D9D]" />
                </>
              )}
              <span className={`truncate ${gitBadge ? getGitBadgeColor(gitBadge) : ""}`}>
                {item.name}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {gitBadge && (
                <span className={`text-[11px] font-semibold ${getGitBadgeColor(gitBadge)}`}>
                  {gitBadge}
                </span>
              )}
              <div className="hidden group-hover:flex items-center gap-0.5">
                {item.isDir && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpanded((prev) => ({ ...prev, [item.path]: true }));
                      setCreating({ parentDir: item.path, isDir: false });
                      setNewEntryName("");
                    }}
                    className="p-0.5 rounded hover:bg-[#37373D] text-[#9D9D9D] hover:text-[#E4E4E4] cursor-pointer"
                    title="Buat File Baru di Folder Ini"
                  >
                    <FilePlus className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRenamingPath(item.path);
                    setRenameValue(item.name);
                  }}
                  className="p-0.5 rounded hover:bg-[#37373D] text-[#9D9D9D] hover:text-[#E4E4E4] cursor-pointer"
                  title="Ubah Nama"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void onDeleteEntry(item.path, item.name);
                  }}
                  className="p-0.5 rounded hover:bg-[#37373D] text-[#9D9D9D] hover:text-[#F14C4C] cursor-pointer"
                  title="Hapus"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          {item.isDir && isExpanded && item.children && (
            <div>{renderTree(item.children, depth + 1)}</div>
          )}
        </div>
      );
    });

  return (
    <div className="h-full flex flex-col bg-[#181818]">
      <div className="h-[35px] px-3 border-b border-[#2B2B2B] flex items-center justify-between shrink-0">
        <span className="text-[11px] font-semibold tracking-[0.04em] uppercase text-[#9D9D9D]">
          Explorer
        </span>
        {workspaceRoot && (
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                setCreating({ parentDir: workspaceRoot, isDir: false });
                setNewEntryName("");
              }}
              className="p-1 rounded text-[#9D9D9D] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] cursor-pointer"
              title="File Baru"
            >
              <FilePlus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCreating({ parentDir: workspaceRoot, isDir: true });
                setNewEntryName("");
              }}
              className="p-1 rounded text-[#9D9D9D] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] cursor-pointer"
              title="Folder Baru"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onRefresh}
              className="p-1 rounded text-[#9D9D9D] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] cursor-pointer"
              title="Segarkan Explorer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="px-3 py-1.5 text-[12px] text-[#F14C4C] bg-[rgba(241,76,76,0.14)] border-b border-[#2B2B2B]">
          {errorMsg}
        </div>
      )}

      {creating && (
        <form onSubmit={handleSubmitCreate} className="px-2 py-1.5 border-b border-[#2B2B2B]">
          <input
            type="text"
            autoFocus
            placeholder={creating.isDir ? "Nama folder baru..." : "Nama file baru..."}
            value={newEntryName}
            onChange={(e) => setNewEntryName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setCreating(null);
            }}
            className="w-full h-[26px] px-2 bg-[#252526] border border-[#0078D4] rounded text-[12px] text-[#E4E4E4] placeholder-[#6E7681] focus:outline-none"
          />
        </form>
      )}

      <div className="flex-1 overflow-y-auto py-1">
        {!workspaceRoot ? (
          <div className="px-3 py-4 flex flex-col gap-2.5">
            <p className="text-[12px] text-[#9D9D9D]">
              Belum ada folder workspace yang dibuka.
            </p>
            <button
              type="button"
              onClick={onOpenFolder}
              className="h-[28px] px-3 rounded bg-[#0078D4] text-[#E4E4E4] text-[12px] font-medium hover:bg-[#1A8AD4] active:bg-[#005FA3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0078D4] cursor-pointer"
            >
              Buka Folder
            </button>
          </div>
        ) : entries.length === 0 ? (
          <p className="px-3 py-3 text-[12px] text-[#6E7681]">Folder kosong.</p>
        ) : (
          renderTree(entries, 0)
        )}
      </div>
    </div>
  );
}
