import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { bracketMatching, indentOnInput } from "@codemirror/language";
import { searchKeymap } from "@codemirror/search";
import { Compartment, EditorState } from "@codemirror/state";
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { FolderOpen, Github, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { errorLensExtension, setDiagnosticsEffect } from "../lib/errorLens";
import { getLanguageExtension, vsCodeDarkHighlight } from "../lib/language";
import type { DiagnosticItem, GitDiffResult, OpenTab } from "../types";

interface CodeEditorAreaProps {
  tabs: OpenTab[];
  activeTabPath: string | null;
  diagnostics: DiagnosticItem[];
  activeDiff: GitDiffResult | null;
  recentFolders: string[];
  onSelectTab: (path: string) => void;
  onCloseTab: (path: string) => void;
  onChangeContent: (path: string, content: string) => void;
  onCursorChange: (line: number, col: number) => void;
  onSaveShortcut: () => void;
  onFormatShortcut: () => void;
  onCloseDiff: () => void;
  onOpenFolder: () => void;
  onOpenRecentFolder: (folder: string) => void;
  onOpenGitHubLogin: () => void;
}

export function CodeEditorArea({
  tabs,
  activeTabPath,
  diagnostics,
  activeDiff,
  recentFolders,
  onSelectTab,
  onCloseTab,
  onChangeContent,
  onCursorChange,
  onSaveShortcut,
  onFormatShortcut,
  onCloseDiff,
  onOpenFolder,
  onOpenRecentFolder,
  onOpenGitHubLogin,
}: CodeEditorAreaProps) {
  const editorHostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const langCompartmentRef = useRef(new Compartment());
  const callbacksRef = useRef({
    onChangeContent,
    onCursorChange,
    onSaveShortcut,
    onFormatShortcut,
  });
  callbacksRef.current = {
    onChangeContent,
    onCursorChange,
    onSaveShortcut,
    onFormatShortcut,
  };

  const activeTab = tabs.find((t) => t.path === activeTabPath) ?? null;
  const activePathRef = useRef<string | null>(activeTabPath);
  activePathRef.current = activeTabPath;

  // Mount CodeMirror instance once when editor host is visible
  useEffect(() => {
    if (!editorHostRef.current || !activeTab || activeDiff) {
      if (viewRef.current) {
        viewRef.current.destroy();
        viewRef.current = null;
      }
      return;
    }

    if (!viewRef.current) {
      const state = EditorState.create({
        doc: activeTab.content,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          history(),
          indentOnInput(),
          bracketMatching(),
          vsCodeDarkHighlight,
          errorLensExtension(),
          langCompartmentRef.current.of(getLanguageExtension(activeTab.path)),
          keymap.of([
            {
              key: "Mod-s",
              run: () => {
                callbacksRef.current.onSaveShortcut();
                return true;
              },
            },
            {
              key: "Shift-Alt-f",
              run: () => {
                callbacksRef.current.onFormatShortcut();
                return true;
              },
            },
            indentWithTab,
            ...defaultKeymap,
            ...historyKeymap,
            ...searchKeymap,
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && activePathRef.current) {
              callbacksRef.current.onChangeContent(
                activePathRef.current,
                update.state.doc.toString()
              );
            }
            if (update.selectionSet || update.docChanged) {
              const head = update.state.selection.main.head;
              const lineInfo = update.state.doc.lineAt(head);
              callbacksRef.current.onCursorChange(
                lineInfo.number,
                head - lineInfo.from + 1
              );
            }
          }),
        ],
      });

      viewRef.current = new EditorView({
        state,
        parent: editorHostRef.current,
      });
    }
  }, [activeTab?.path, !!activeDiff]);

  // Sync external content changes (e.g., Prettier format or tab switch)
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !activeTab || activeDiff) return;
    const currentDoc = view.state.doc.toString();
    if (currentDoc !== activeTab.content) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: activeTab.content },
        effects: langCompartmentRef.current.reconfigure(
          getLanguageExtension(activeTab.path)
        ),
      });
    }
  }, [activeTab?.path, activeTab?.content, activeDiff]);

  // Push Error Lens diagnostics to CodeMirror
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !activeTab || activeDiff) return;
    const fileDiags = diagnostics.filter((d) => d.filePath === activeTab.path);
    view.dispatch({ effects: setDiagnosticsEffect.of(fileDiags) });
  }, [diagnostics, activeTab?.path, activeDiff]);

  return (
    <main className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#1F1F1F] overflow-hidden">
      {/* Multi-Tab Bar */}
      {tabs.length > 0 && (
        <div
          role="tablist"
          aria-label="Open Files"
          className="h-[35px] shrink-0 bg-[#181818] border-b border-[#2B2B2B] flex items-center overflow-x-auto"
        >
          {tabs.map((tab) => {
            const isActive = !activeDiff && tab.path === activeTabPath;
            const isDirty = tab.content !== tab.savedContent;
            return (
              <div
                key={tab.path}
                role="tab"
                aria-selected={isActive}
                tabIndex={0}
                onClick={() => {
                  if (activeDiff) onCloseDiff();
                  onSelectTab(tab.path);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    if (activeDiff) onCloseDiff();
                    onSelectTab(tab.path);
                  }
                }}
                className={`group h-full px-3 border-r border-[#2B2B2B] flex items-center gap-2 text-[13px] shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#0078D4] focus-visible:outline-offset-[-2px] ${
                  isActive
                    ? "bg-[#1F1F1F] text-[#E4E4E4] border-t-2 border-t-[#0078D4]"
                    : "bg-[#181818] text-[#9D9D9D] hover:bg-[#1F1F1F] hover:text-[#CCCCCC] border-t-2 border-t-transparent"
                }`}
              >
                <span className="truncate max-w-[160px]">{tab.name}</span>
                {isDirty && (
                  <span
                    className="w-2 h-2 rounded-full bg-[#E4E4E4] shrink-0"
                    title="Belum disimpan"
                  />
                )}
                <button
                  type="button"
                  aria-label={`Tutup ${tab.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.path);
                  }}
                  className="p-0.5 rounded text-[#9D9D9D] hover:bg-[#37373D] hover:text-[#E4E4E4] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Diff Viewer Mode (F-09) */}
      {activeDiff ? (
        <div className="flex-1 min-h-0 flex flex-col bg-[#1F1F1F]">
          <div className="h-[32px] px-3 bg-[#252526] border-b border-[#2B2B2B] flex items-center justify-between shrink-0">
            <span className="text-[12px] font-medium text-[#E4E4E4]">
              Git Diff: {activeDiff.filePath}
            </span>
            <button
              type="button"
              onClick={onCloseDiff}
              className="h-[22px] px-2 rounded text-[12px] text-[#CCCCCC] hover:bg-[#37373D] cursor-pointer"
            >
              Tutup Diff
            </button>
          </div>
          <div className="flex-1 overflow-auto p-3 font-mono text-[13px] leading-[20px]">
            {activeDiff.diff.trim().length === 0 ? (
              <p className="text-[#9D9D9D]">
                Tidak ada diff teks (file baru / untracked atau belum ada perubahan).
              </p>
            ) : (
              activeDiff.diff.split("\n").map((line, idx) => {
                let cls = "text-[#CCCCCC]";
                if (line.startsWith("+") && !line.startsWith("+++")) {
                  cls = "bg-[rgba(78,201,176,0.12)] text-[#4EC9B0]";
                } else if (line.startsWith("-") && !line.startsWith("---")) {
                  cls = "bg-[rgba(241,76,76,0.12)] text-[#F14C4C]";
                } else if (line.startsWith("@@")) {
                  cls = "text-[#569CD6]";
                }
                return (
                  <div key={idx} className={`px-2 whitespace-pre ${cls}`}>
                    {line || " "}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : activeTab ? (
        <div ref={editorHostRef} className="flex-1 min-h-0 overflow-hidden" />
      ) : (
        /* Welcome / Empty State */
        <div className="flex-1 overflow-y-auto p-10 flex items-start justify-start">
          <div className="max-w-[520px] w-full flex flex-col gap-6">
            <div className="flex flex-col gap-1.5">
              <h1 className="text-[18px] font-semibold text-[#E4E4E4]">MyCode</h1>
              <p className="text-[13px] text-[#9D9D9D]">
                IDE code editor desktop ringan berbasis Rust. Buka folder workspace
                untuk mulai mengedit, memformat, dan menjalankan kode.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenFolder}
                className="h-[32px] px-3.5 rounded bg-[#0078D4] text-[#E4E4E4] text-[13px] font-medium hover:bg-[#1A8AD4] active:bg-[#005FA3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0078D4] focus-visible:outline-offset-2 flex items-center gap-2 cursor-pointer"
              >
                <FolderOpen className="w-4 h-4" />
                <span>Buka Folder Workspace</span>
              </button>
              <button
                type="button"
                onClick={onOpenGitHubLogin}
                className="h-[32px] px-3.5 rounded border border-[#2B2B2B] text-[#CCCCCC] text-[13px] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#0078D4] flex items-center gap-2 cursor-pointer"
              >
                <Github className="w-4 h-4" />
                <span>Masuk dengan GitHub (Opsional)</span>
              </button>
            </div>

            {recentFolders.length > 0 && (
              <div className="flex flex-col gap-2 pt-2 border-t border-[#2B2B2B]">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#9D9D9D]">
                  Workspace Terakhir
                </h2>
                <div className="flex flex-col divide-y divide-[#2B2B2B] border border-[#2B2B2B] rounded">
                  {recentFolders.slice(0, 5).map((folder) => (
                    <button
                      key={folder}
                      type="button"
                      onClick={() => onOpenRecentFolder(folder)}
                      className="px-3 py-2 text-left text-[12.5px] text-[#CCCCCC] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] truncate cursor-pointer"
                      title={folder}
                    >
                      {folder}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="text-[12px] text-[#6E7681] flex flex-col gap-1">
              <span>Pintasan cepat: Ctrl+S Simpan, Shift+Alt+F Prettier, F5 Jalankan, Ctrl+B Sidebar, Ctrl+` Terminal</span>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
