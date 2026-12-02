import { Files, GitBranch } from "lucide-react";

export type SidebarView = "explorer" | "git";

interface ActivityBarProps {
  activeView: SidebarView;
  sidebarOpen: boolean;
  gitChangeCount: number;
  onSelectView: (view: SidebarView) => void;
}

export function ActivityBar({
  activeView,
  sidebarOpen,
  gitChangeCount,
  onSelectView,
}: ActivityBarProps) {
  return (
    <nav
      aria-label="Workbench Views"
      className="w-[44px] shrink-0 bg-[#181818] border-r border-[#2B2B2B] flex flex-col items-center py-1"
    >
      <button
        type="button"
        onClick={() => onSelectView("explorer")}
        aria-label="Explorer"
        aria-pressed={sidebarOpen && activeView === "explorer"}
        className={`relative w-[44px] h-[44px] flex items-center justify-center focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#0078D4] focus-visible:outline-offset-[-2px] cursor-pointer ${
          sidebarOpen && activeView === "explorer"
            ? "text-[#E4E4E4] border-l-2 border-[#0078D4]"
            : "text-[#858585] hover:text-[#E4E4E4] border-l-2 border-transparent"
        }`}
        title="Explorer (Ctrl+Shift+E)"
      >
        <Files className="w-5 h-5" />
      </button>

      <button
        type="button"
        onClick={() => onSelectView("git")}
        aria-label="Source Control"
        aria-pressed={sidebarOpen && activeView === "git"}
        className={`relative w-[44px] h-[44px] flex items-center justify-center focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#0078D4] focus-visible:outline-offset-[-2px] cursor-pointer ${
          sidebarOpen && activeView === "git"
            ? "text-[#E4E4E4] border-l-2 border-[#0078D4]"
            : "text-[#858585] hover:text-[#E4E4E4] border-l-2 border-transparent"
        }`}
        title="Source Control / Git GUI"
      >
        <GitBranch className="w-5 h-5" />
        {gitChangeCount > 0 && (
          <span className="absolute bottom-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded bg-[#0078D4] text-[#E4E4E4] text-[10px] font-semibold flex items-center justify-center leading-none">
            {gitChangeCount > 99 ? "99+" : gitChangeCount}
          </span>
        )}
      </button>
    </nav>
  );
}
