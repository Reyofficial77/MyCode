import {
  FolderOpen,
  Github,
  LogOut,
  PanelBottom,
  PanelLeft,
  Play,
  Square,
  Wand2,
} from "lucide-react";
import type { GitHubProfile } from "../types";

interface TopBarProps {
  workspaceName: string | null;
  hasActiveFile: boolean;
  isRunning: boolean;
  sidebarOpen: boolean;
  bottomPanelOpen: boolean;
  githubProfile: GitHubProfile | null;
  onOpenFolder: () => void;
  onFormat: () => void;
  onRun: () => void;
  onStop: () => void;
  onToggleSidebar: () => void;
  onToggleBottomPanel: () => void;
  onOpenGitHubLogin: () => void;
  onGitHubSignOut: () => void;
}

export function TopBar({
  workspaceName,
  hasActiveFile,
  isRunning,
  sidebarOpen,
  bottomPanelOpen,
  githubProfile,
  onOpenFolder,
  onFormat,
  onRun,
  onStop,
  onToggleSidebar,
  onToggleBottomPanel,
  onOpenGitHubLogin,
  onGitHubSignOut,
}: TopBarProps) {
  return (
    <header className="h-[36px] w-full shrink-0 bg-[#181818] border-b border-[#2B2B2B] px-3 flex items-center justify-between gap-2">
      {/* Left: Brand & Workspace */}
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-[13px] font-semibold text-[#E4E4E4] tracking-tight">
          MyCode
        </span>
        {workspaceName && (
          <span
            className="text-[12px] text-[#9D9D9D] bg-[#252526] border border-[#2B2B2B] rounded px-2 py-0.5 truncate max-w-[220px]"
            title={workspaceName}
          >
            {workspaceName}
          </span>
        )}
      </div>

      {/* Center: Primary Actions */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenFolder}
          className="h-[26px] px-2.5 rounded text-[12px] text-[#CCCCCC] border border-[#2B2B2B] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] active:bg-[#37373D] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#0078D4] flex items-center gap-1.5 cursor-pointer"
          title="Buka Folder Workspace"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Buka Folder</span>
        </button>

        <button
          type="button"
          onClick={onFormat}
          disabled={!hasActiveFile}
          className="h-[26px] px-2.5 rounded text-[12px] text-[#CCCCCC] border border-[#2B2B2B] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] active:bg-[#37373D] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#0078D4] disabled:text-[#6E7681] disabled:border-[#252526] disabled:hover:bg-transparent disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
          title="Format Dokumen dengan Prettier (Shift+Alt+F)"
        >
          <Wand2 className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Format</span>
        </button>

        {isRunning ? (
          <button
            type="button"
            onClick={onStop}
            className="h-[26px] px-3 rounded text-[12px] font-medium bg-[#F14C4C] text-[#181818] hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0078D4] flex items-center gap-1.5 cursor-pointer"
            title="Hentikan Eksekusi"
          >
            <Square className="w-3 h-3 fill-current" />
            <span>Hentikan</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onRun}
            disabled={!hasActiveFile}
            className="h-[26px] px-3 rounded text-[12px] font-medium bg-[#0078D4] text-[#E4E4E4] hover:bg-[#1A8AD4] active:bg-[#005FA3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0078D4] focus-visible:outline-offset-2 disabled:bg-[#2B2B2B] disabled:text-[#6E7681] disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
            title="Jalankan Kode (F5)"
          >
            <Play className="w-3 h-3 fill-current" />
            <span>Jalankan</span>
          </button>
        )}
      </div>

      {/* Right: Layout toggles & Optional GitHub Auth */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-pressed={sidebarOpen}
          className={`h-[26px] w-[26px] rounded flex items-center justify-center border border-transparent hover:bg-[#2A2D2E] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#0078D4] cursor-pointer ${
            sidebarOpen ? "text-[#E4E4E4]" : "text-[#6E7681]"
          }`}
          title="Toggle Bilah Sisi (Ctrl+B)"
        >
          <PanelLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onToggleBottomPanel}
          aria-pressed={bottomPanelOpen}
          className={`h-[26px] w-[26px] rounded flex items-center justify-center border border-transparent hover:bg-[#2A2D2E] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#0078D4] cursor-pointer ${
            bottomPanelOpen ? "text-[#E4E4E4]" : "text-[#6E7681]"
          }`}
          title="Toggle Panel Bawah (Ctrl+`)"
        >
          <PanelBottom className="w-4 h-4" />
        </button>

        <div className="w-[1px] h-4 bg-[#2B2B2B] mx-1" />

        {githubProfile ? (
          <div className="flex items-center gap-1.5">
            {githubProfile.avatarUrl && (
              <img
                src={githubProfile.avatarUrl}
                alt={`Avatar ${githubProfile.login}`}
                width={20}
                height={20}
                className="w-5 h-5 rounded-full border border-[#2B2B2B]"
              />
            )}
            <span className="text-[12px] text-[#E4E4E4] max-w-[110px] truncate">
              {githubProfile.login}
            </span>
            <button
              type="button"
              onClick={onGitHubSignOut}
              className="h-[24px] w-[24px] rounded flex items-center justify-center text-[#9D9D9D] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#0078D4] cursor-pointer"
              title="Keluar dari GitHub"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenGitHubLogin}
            className="h-[26px] px-2.5 rounded text-[12px] text-[#CCCCCC] border border-[#2B2B2B] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] active:bg-[#37373D] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#0078D4] flex items-center gap-1.5 cursor-pointer"
            title="Masuk dengan GitHub (Opsional)"
          >
            <Github className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Masuk GitHub</span>
          </button>
        )}
      </div>
    </header>
  );
}
