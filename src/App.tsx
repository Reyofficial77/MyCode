import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityBar, type SidebarView } from "./components/ActivityBar";
import { BottomPanel, type BottomTab } from "./components/BottomPanel";
import { CodeEditorArea } from "./components/CodeEditorArea";
import { ExplorerSidebar } from "./components/ExplorerSidebar";
import { GitHubLoginModal } from "./components/GitHubLoginModal";
import { SourceControlSidebar } from "./components/SourceControlSidebar";
import { StatusBar } from "./components/StatusBar";
import { TopBar } from "./components/TopBar";
import { runQuickClientDiagnostics } from "./lib/errorLens";
import { ipc, isTauriEnv, pickWorkspaceFolder } from "./lib/ipc";
import { detectLanguageName, formatWithBundledPrettier } from "./lib/language";
import type {
  DiagnosticItem,
  FileEntry,
  GitDiffResult,
  GitFileStatus,
  GitHubProfile,
  GitStatusSummary,
  OpenTab,
  OutputLogEvent,
  WorkspaceState,
} from "./types";

const DEFAULT_STATE: WorkspaceState = {
  recentFolders: [],
  lastOpenedFolder: null,
  sidebarWidth: 240,
  bottomPanelHeight: 220,
  settings: {
    fontSize: 13,
    tabSize: 2,
    wordWrap: false,
    formatOnSave: false,
    shellPath: "powershell.exe",
    theme: "dark-modern",
  },
};

export function App() {
  const [workspaceRoot, setWorkspaceRoot] = useState<string | null>(null);
  const [workspaceState, setWorkspaceState] = useState<WorkspaceState>(DEFAULT_STATE);
  const [fileTree, setFileTree] = useState<FileEntry[]>([]);
  const [tabs, setTabs] = useState<OpenTab[]>([]);
  const [activeTabPath, setActiveTabPath] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<DiagnosticItem[]>([]);
  const [outputLogs, setOutputLogs] = useState<OutputLogEvent[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [prettierStatus, setPrettierStatus] = useState<"ok" | "error" | "idle">("idle");

  const [sidebarView, setSidebarView] = useState<SidebarView>("explorer");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [bottomPanelOpen, setBottomPanelOpen] = useState(true);
  const [bottomTab, setBottomTab] = useState<BottomTab>("terminal");

  const [cursor, setCursor] = useState({ line: 1, col: 1 });
  const [gitStatus, setGitStatus] = useState<GitStatusSummary | null>(null);
  const [gitBranches, setGitBranches] = useState<string[]>([]);
  const [activeDiff, setActiveDiff] = useState<GitDiffResult | null>(null);

  const [githubProfile, setGithubProfile] = useState<GitHubProfile | null>(null);
  const [githubModalOpen, setGithubModalOpen] = useState(false);

  const sidebarWidthRef = useRef(workspaceState.sidebarWidth);
  const bottomHeightRef = useRef(workspaceState.bottomPanelHeight);
  sidebarWidthRef.current = workspaceState.sidebarWidth;
  bottomHeightRef.current = workspaceState.bottomPanelHeight;

  const appendOutput = useCallback(
    (stream: OutputLogEvent["stream"], text: string) => {
      setOutputLogs((prev) => [...prev, { stream, text }]);
    },
    []
  );

  const persistState = useCallback((next: WorkspaceState) => {
    setWorkspaceState(next);
    if (isTauriEnv()) {
      void ipc.saveWorkspaceState(next);
    }
  }, []);

  const refreshGit = useCallback(async (root: string) => {
    if (!isTauriEnv()) return;
    try {
      const summary = await ipc.gitStatus(root);
      setGitStatus(summary);
      if (summary.isRepo) {
        const branches = await ipc.gitListBranches(root);
        setGitBranches(branches);
      } else {
        setGitBranches([]);
      }
    } catch {
      setGitStatus(null);
    }
  }, []);

  const refreshTree = useCallback(async (root: string) => {
    if (!isTauriEnv()) return;
    try {
      const tree = await ipc.readWorkspaceTree(root);
      setFileTree(tree);
    } catch (err) {
      appendOutput("stderr", `[Explorer] ${String(err)}\n`);
    }
  }, [appendOutput]);

  const openWorkspace = useCallback(
    async (folder: string) => {
      setWorkspaceRoot(folder);
      setTabs([]);
      setActiveTabPath(null);
      setActiveDiff(null);
      setDiagnostics([]);

      const nextRecent = [
        folder,
        ...workspaceState.recentFolders.filter((f) => f !== folder),
      ].slice(0, 8);
      persistState({
        ...workspaceState,
        lastOpenedFolder: folder,
        recentFolders: nextRecent,
      });

      await Promise.all([refreshTree(folder), refreshGit(folder)]);
      if (isTauriEnv()) {
        void ipc.startWorkspaceWatcher(folder).catch(() => {});
      }
    },
    [workspaceState, persistState, refreshTree, refreshGit]
  );

  // Initial load: persisted state, optional GitHub profile, event listeners
  useEffect(() => {
    if (!isTauriEnv()) return;

    void ipc.loadWorkspaceState().then((st) => {
      setWorkspaceState(st);
    });
    void ipc.githubGetProfile().then((prof) => {
      if (prof) setGithubProfile(prof);
    });

    let unlistenLog: (() => void) | undefined;
    void ipc.onOutputLog((ev) => {
      setOutputLogs((prev) => [...prev, ev]);
    }).then((fn) => {
      unlistenLog = fn;
    });

    return () => {
      if (unlistenLog) unlistenLog();
    };
  }, []);

  // File watcher listener
  useEffect(() => {
    if (!isTauriEnv() || !workspaceRoot) return;
    let unlisten: (() => void) | undefined;
    let timer: number | undefined;
    void ipc.onFsChanged(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void refreshTree(workspaceRoot);
        void refreshGit(workspaceRoot);
      }, 300);
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      window.clearTimeout(timer);
      if (unlisten) unlisten();
    };
  }, [workspaceRoot, refreshTree, refreshGit]);

  const handleOpenFolderDialog = useCallback(async () => {
    const folder = await pickWorkspaceFolder();
    if (folder) {
      await openWorkspace(folder);
    }
  }, [openWorkspace]);

  const handleOpenFile = useCallback(
    async (filePath: string, name: string) => {
      setActiveDiff(null);
      const existing = tabs.find((t) => t.path === filePath);
      if (existing) {
        setActiveTabPath(filePath);
        return;
      }
      if (!workspaceRoot || !isTauriEnv()) return;
      try {
        const content = await ipc.readFileContent(workspaceRoot, filePath);
        const tab: OpenTab = {
          path: filePath,
          name,
          content,
          savedContent: content,
          language: detectLanguageName(filePath),
        };
        setTabs((prev) => [...prev, tab]);
        setActiveTabPath(filePath);
      } catch (err) {
        appendOutput("stderr", `[Editor] ${String(err)}\n`);
        setBottomPanelOpen(true);
        setBottomTab("output");
      }
    },
    [tabs, workspaceRoot, appendOutput]
  );

  const handleCloseTab = useCallback(
    (path: string) => {
      const target = tabs.find((t) => t.path === path);
      if (target && target.content !== target.savedContent) {
        const ok = window.confirm(
          `File "${target.name}" memiliki perubahan yang belum disimpan. Tutup tab tanpa menyimpan?`
        );
        if (!ok) return;
      }
      setTabs((prev) => {
        const next = prev.filter((t) => t.path !== path);
        if (activeTabPath === path) {
          setActiveTabPath(next.length > 0 ? next[next.length - 1].path : null);
        }
        return next;
      });
    },
    [tabs, activeTabPath]
  );

  const activeTab = useMemo(
    () => tabs.find((t) => t.path === activeTabPath) ?? null,
    [tabs, activeTabPath]
  );

  // Debounced Error Lens diagnostics (<= 350ms)
  useEffect(() => {
    if (!activeTab) return;
    const timer = window.setTimeout(async () => {
      const quick = runQuickClientDiagnostics(activeTab.path, activeTab.content);
      let backend: DiagnosticItem[] = [];
      if (isTauriEnv() && workspaceRoot) {
        try {
          backend = await ipc.runDiagnostics(
            activeTab.path,
            activeTab.content,
            workspaceRoot
          );
        } catch {
          backend = [];
        }
      }
      const merged = backend.length > 0 ? backend : quick;
      setDiagnostics((prev) => [
        ...prev.filter((d) => d.filePath !== activeTab.path),
        ...merged,
      ]);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [activeTab?.path, activeTab?.content, workspaceRoot]);

  const handleFormatActive = useCallback(async () => {
    if (!activeTab || !workspaceRoot) return;
    try {
      if (isTauriEnv()) {
        const localRes = await ipc.formatWithLocalPrettier(
          activeTab.path,
          activeTab.content,
          workspaceRoot
        );
        if (localRes.usedLocal) {
          if (localRes.error) {
            setPrettierStatus("error");
            appendOutput("stderr", `[Prettier] ${localRes.error}\n`);
            setBottomPanelOpen(true);
            setBottomTab("output");
            return;
          }
          if (localRes.ignored) {
            setPrettierStatus("ok");
            appendOutput("system", `[Prettier] Dilewati sesuai .prettierignore: ${activeTab.name}\n`);
            return;
          }
          if (localRes.formatted !== null) {
            setTabs((prev) =>
              prev.map((t) =>
                t.path === activeTab.path ? { ...t, content: localRes.formatted! } : t
              )
            );
            setPrettierStatus("ok");
            appendOutput("system", `[Prettier] Berhasil memformat ${activeTab.name} (local workspace)\n`);
            return;
          }
        }
      }

      // Bundled Prettier fallback (esbenp.prettier-vscode parity)
      const formatted = await formatWithBundledPrettier(
        activeTab.path,
        activeTab.content,
        workspaceState.settings.tabSize
      );
      setTabs((prev) =>
        prev.map((t) =>
          t.path === activeTab.path ? { ...t, content: formatted } : t
        )
      );
      setPrettierStatus("ok");
      appendOutput("system", `[Prettier] Berhasil memformat ${activeTab.name} (bundled)\n`);
    } catch (err) {
      setPrettierStatus("error");
      appendOutput("stderr", `[Prettier] ${String(err)}\n`);
      setBottomPanelOpen(true);
      setBottomTab("output");
    }
  }, [activeTab, workspaceRoot, workspaceState.settings.tabSize, appendOutput]);

  const handleSaveActive = useCallback(async () => {
    if (!activeTab || !workspaceRoot || !isTauriEnv()) return;
    try {
      await ipc.writeFileContent(workspaceRoot, activeTab.path, activeTab.content);
      setTabs((prev) =>
        prev.map((t) =>
          t.path === activeTab.path ? { ...t, savedContent: t.content } : t
        )
      );
      void refreshGit(workspaceRoot);
    } catch (err) {
      appendOutput("stderr", `[Save] ${String(err)}\n`);
      setBottomPanelOpen(true);
      setBottomTab("output");
    }
  }, [activeTab, workspaceRoot, refreshGit, appendOutput]);

  const handleRunActive = useCallback(async () => {
    if (!activeTab || !workspaceRoot || !isTauriEnv()) return;
    setBottomPanelOpen(true);
    setBottomTab("output");
    if (activeTab.content !== activeTab.savedContent) {
      await handleSaveActive();
    }
    setIsRunning(true);
    try {
      await ipc.runCodeFile(activeTab.path, workspaceRoot);
    } catch (err) {
      appendOutput("stderr", `[Interpreter] ${String(err)}\n`);
    } finally {
      setIsRunning(false);
    }
  }, [activeTab, workspaceRoot, handleSaveActive, appendOutput]);

  const handleStopRun = useCallback(async () => {
    if (!isTauriEnv()) return;
    await ipc.stopCodeFile();
    setIsRunning(false);
    appendOutput("system", "[Run] Eksekusi dihentikan oleh pengguna.\n");
  }, [appendOutput]);

  // Global keyboard shortcuts (F-08)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setSidebarOpen((o) => !o);
      } else if (e.ctrlKey && e.key === "`") {
        e.preventDefault();
        setBottomPanelOpen((o) => !o);
      } else if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "e") {
        e.preventDefault();
        setSidebarOpen(true);
        setSidebarView("explorer");
      } else if (e.key === "F5") {
        e.preventDefault();
        void handleRunActive();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleRunActive]);

  // Resizable Sidebar & Bottom Panel drag handlers
  const startSidebarResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarWidthRef.current;
    const onMove = (ev: MouseEvent) => {
      const nextW = Math.min(420, Math.max(180, startW + (ev.clientX - startX)));
      setWorkspaceState((prev) => ({ ...prev, sidebarWidth: nextW }));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      persistState({ ...workspaceState, sidebarWidth: sidebarWidthRef.current });
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const startBottomResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = bottomHeightRef.current;
    const onMove = (ev: MouseEvent) => {
      const nextH = Math.min(480, Math.max(120, startH - (ev.clientY - startY)));
      setWorkspaceState((prev) => ({ ...prev, bottomPanelHeight: nextH }));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      persistState({ ...workspaceState, bottomPanelHeight: bottomHeightRef.current });
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const gitStatusMap = useMemo(() => {
    const map: Record<string, GitFileStatus> = {};
    if (gitStatus) {
      for (const item of [...gitStatus.changes, ...gitStatus.staged]) {
        map[item.path] = item;
      }
    }
    return map;
  }, [gitStatus]);

  const workspaceName = workspaceRoot
    ? workspaceRoot.split(/[\\/]/).filter(Boolean).pop() ?? workspaceRoot
    : null;

  const errorCount = diagnostics.filter((d) => d.severity === "error").length;
  const warningCount = diagnostics.filter((d) => d.severity === "warning").length;
  const gitChangeCount =
    (gitStatus?.staged.length ?? 0) + (gitStatus?.changes.length ?? 0);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#181818] text-[#CCCCCC] overflow-hidden">
      <TopBar
        workspaceName={workspaceName}
        hasActiveFile={!!activeTab}
        isRunning={isRunning}
        sidebarOpen={sidebarOpen}
        bottomPanelOpen={bottomPanelOpen}
        githubProfile={githubProfile}
        onOpenFolder={() => void handleOpenFolderDialog()}
        onFormat={() => void handleFormatActive()}
        onRun={() => void handleRunActive()}
        onStop={() => void handleStopRun()}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        onToggleBottomPanel={() => setBottomPanelOpen((o) => !o)}
        onOpenGitHubLogin={() => setGithubModalOpen(true)}
        onGitHubSignOut={async () => {
          if (isTauriEnv()) await ipc.githubSignOut();
          setGithubProfile(null);
        }}
      />

      {/* Workbench Middle */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <ActivityBar
          activeView={sidebarView}
          sidebarOpen={sidebarOpen}
          gitChangeCount={gitChangeCount}
          onSelectView={(v) => {
            if (sidebarOpen && sidebarView === v) {
              setSidebarOpen(false);
            } else {
              setSidebarView(v);
              setSidebarOpen(true);
            }
          }}
        />

        {sidebarOpen && (
          <>
            <aside
              aria-label="Sidebar"
              style={{ width: `${workspaceState.sidebarWidth}px` }}
              className="shrink-0 h-full border-r border-[#2B2B2B] overflow-hidden"
            >
              {sidebarView === "explorer" ? (
                <ExplorerSidebar
                  workspaceRoot={workspaceRoot}
                  entries={fileTree}
                  activeFilePath={activeTabPath}
                  gitStatusMap={gitStatusMap}
                  onOpenFolder={() => void handleOpenFolderDialog()}
                  onSelectFile={(p, n) => void handleOpenFile(p, n)}
                  onRefresh={() => workspaceRoot && void refreshTree(workspaceRoot)}
                  onCreateEntry={async (parentDir, name, isDir) => {
                    if (!workspaceRoot) return;
                    const created = await ipc.createFsEntry(
                      workspaceRoot,
                      parentDir,
                      name,
                      isDir
                    );
                    await refreshTree(workspaceRoot);
                    if (!isDir) {
                      await handleOpenFile(created, name.trim());
                    }
                  }}
                  onRenameEntry={async (oldPath, newName) => {
                    if (!workspaceRoot) return;
                    await ipc.renameFsEntry(workspaceRoot, oldPath, newName);
                    await refreshTree(workspaceRoot);
                  }}
                  onDeleteEntry={async (targetPath, name) => {
                    if (!workspaceRoot) return;
                    if (!window.confirm(`Hapus "${name}" secara permanen?`)) return;
                    await ipc.deleteFsEntry(workspaceRoot, targetPath);
                    setTabs((prev) => prev.filter((t) => t.path !== targetPath));
                    if (activeTabPath === targetPath) setActiveTabPath(null);
                    await refreshTree(workspaceRoot);
                  }}
                />
              ) : (
                <SourceControlSidebar
                  workspaceRoot={workspaceRoot}
                  status={gitStatus}
                  onRefresh={() => workspaceRoot && void refreshGit(workspaceRoot)}
                  onInitRepo={async () => {
                    if (!workspaceRoot) return;
                    const out = await ipc.gitInitRepo(workspaceRoot);
                    appendOutput("system", `[Git] ${out}\n`);
                    await refreshGit(workspaceRoot);
                  }}
                  onStageFile={async (p) => {
                    if (!workspaceRoot) return;
                    await ipc.gitStageFile(workspaceRoot, p);
                    await refreshGit(workspaceRoot);
                  }}
                  onUnstageFile={async (p) => {
                    if (!workspaceRoot) return;
                    await ipc.gitUnstageFile(workspaceRoot, p);
                    await refreshGit(workspaceRoot);
                  }}
                  onDiscardFile={async (p) => {
                    if (!workspaceRoot) return;
                    if (!window.confirm(`Batalkan perubahan pada "${p}"?`)) return;
                    await ipc.gitDiscardFile(workspaceRoot, p);
                    await refreshGit(workspaceRoot);
                  }}
                  onCommit={async (msg) => {
                    if (!workspaceRoot) return;
                    const out = await ipc.gitCommit(workspaceRoot, msg);
                    appendOutput("system", `[Git Commit]\n${out}\n`);
                    await refreshGit(workspaceRoot);
                  }}
                  onPull={async () => {
                    if (!workspaceRoot) return;
                    setBottomPanelOpen(true);
                    setBottomTab("output");
                    try {
                      const out = await ipc.gitPull(workspaceRoot);
                      appendOutput("system", `[Git Pull]\n${out}\n`);
                      await Promise.all([
                        refreshTree(workspaceRoot),
                        refreshGit(workspaceRoot),
                      ]);
                    } catch (err) {
                      appendOutput("stderr", `[Git Pull] ${String(err)}\n`);
                    }
                  }}
                  onPush={async () => {
                    if (!workspaceRoot) return;
                    setBottomPanelOpen(true);
                    setBottomTab("output");
                    try {
                      const out = await ipc.gitPush(workspaceRoot);
                      appendOutput("system", `[Git Push]\n${out || "Push berhasil."}\n`);
                      await refreshGit(workspaceRoot);
                    } catch (err) {
                      appendOutput("stderr", `[Git Push] ${String(err)}\n`);
                    }
                  }}
                  onInspectDiff={async (filePath, staged) => {
                    if (!workspaceRoot) return;
                    const res = await ipc.gitDiffFile(workspaceRoot, filePath, staged);
                    setActiveDiff(res);
                  }}
                />
              )}
            </aside>

            {/* Vertical Resize Handle */}
            <div
              role="separator"
              aria-orientation="vertical"
              onMouseDown={startSidebarResize}
              className="w-[4px] -ml-[2px] z-10 cursor-col-resize hover:bg-[#0078D4]"
            />
          </>
        )}

        {/* Center Column: Code Editor + Bottom Panel */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          <CodeEditorArea
            tabs={tabs}
            activeTabPath={activeTabPath}
            diagnostics={diagnostics}
            activeDiff={activeDiff}
            recentFolders={workspaceState.recentFolders}
            onSelectTab={setActiveTabPath}
            onCloseTab={handleCloseTab}
            onChangeContent={(path, content) => {
              setTabs((prev) =>
                prev.map((t) => (t.path === path ? { ...t, content } : t))
              );
            }}
            onCursorChange={(line, col) => setCursor({ line, col })}
            onSaveShortcut={() => void handleSaveActive()}
            onFormatShortcut={() => void handleFormatActive()}
            onCloseDiff={() => setActiveDiff(null)}
            onOpenFolder={() => void handleOpenFolderDialog()}
            onOpenRecentFolder={(folder) => void openWorkspace(folder)}
            onOpenGitHubLogin={() => setGithubModalOpen(true)}
          />

          {bottomPanelOpen && (
            <>
              <div
                role="separator"
                aria-orientation="horizontal"
                onMouseDown={startBottomResize}
                className="h-[4px] -mt-[2px] z-10 cursor-row-resize hover:bg-[#0078D4]"
              />
              <div
                style={{ height: `${workspaceState.bottomPanelHeight}px` }}
                className="shrink-0 w-full overflow-hidden"
              >
                <BottomPanel
                  activeTab={bottomTab}
                  workspaceRoot={workspaceRoot}
                  outputLogs={outputLogs}
                  onSelectTab={setBottomTab}
                  onClearOutput={() => setOutputLogs([])}
                  onClose={() => setBottomPanelOpen(false)}
                />
              </div>
            </>
          )}
        </div>
      </div>

      <StatusBar
        branch={gitStatus?.isRepo ? gitStatus.branch : null}
        branches={gitBranches}
        errorCount={errorCount}
        warningCount={warningCount}
        cursorLine={cursor.line}
        cursorCol={cursor.col}
        language={activeTab?.language ?? "Plain Text"}
        prettierStatus={prettierStatus}
        onSwitchBranch={async (branch, createNew) => {
          if (!workspaceRoot) return;
          try {
            const out = await ipc.gitCheckoutBranch(workspaceRoot, branch, createNew);
            appendOutput("system", `[Git Branch] ${out || branch}\n`);
            await Promise.all([refreshTree(workspaceRoot), refreshGit(workspaceRoot)]);
          } catch (err) {
            appendOutput("stderr", `[Git Branch] ${String(err)}\n`);
            setBottomPanelOpen(true);
            setBottomTab("output");
          }
        }}
        onClickPrettier={() => {
          setBottomPanelOpen(true);
          setBottomTab("output");
        }}
      />

      <GitHubLoginModal
        open={githubModalOpen}
        onClose={() => setGithubModalOpen(false)}
        onAuthenticated={(prof) => setGithubProfile(prof)}
      />
    </div>
  );
}

export default App;
