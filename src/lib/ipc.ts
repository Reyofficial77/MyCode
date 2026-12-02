import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import type {
  DeviceFlowPollResult,
  DeviceFlowStart,
  DiagnosticItem,
  FileEntry,
  GitDiffResult,
  GitHubProfile,
  GitStatusSummary,
  OutputLogEvent,
  PrettierResult,
  WorkspaceState,
} from "../types";

export function isTauriEnv(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function pickWorkspaceFolder(): Promise<string | null> {
  if (!isTauriEnv()) return null;
  const selected = await open({
    directory: true,
    multiple: false,
    title: "Pilih Folder Workspace - MyCode",
  });
  return typeof selected === "string" ? selected : null;
}

export async function openExternalUrl(url: string): Promise<void> {
  if (isTauriEnv()) {
    await openUrl(url);
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export const ipc = {
  readWorkspaceTree: (workspaceRoot: string) =>
    invoke<FileEntry[]>("read_workspace_tree", { workspaceRoot }),
  readFileContent: (workspaceRoot: string, filePath: string) =>
    invoke<string>("read_file_content", { workspaceRoot, filePath }),
  writeFileContent: (workspaceRoot: string, filePath: string, content: string) =>
    invoke<void>("write_file_content", { workspaceRoot, filePath, content }),
  createFsEntry: (
    workspaceRoot: string,
    parentDir: string,
    name: string,
    isDir: boolean
  ) => invoke<string>("create_fs_entry", { workspaceRoot, parentDir, name, isDir }),
  renameFsEntry: (workspaceRoot: string, oldPath: string, newName: string) =>
    invoke<string>("rename_fs_entry", { workspaceRoot, oldPath, newName }),
  deleteFsEntry: (workspaceRoot: string, targetPath: string) =>
    invoke<void>("delete_fs_entry", { workspaceRoot, targetPath }),
  startWorkspaceWatcher: (workspaceRoot: string) =>
    invoke<void>("start_workspace_watcher", { workspaceRoot }),
  loadWorkspaceState: () => invoke<WorkspaceState>("load_workspace_state"),
  saveWorkspaceState: (state: WorkspaceState) =>
    invoke<void>("save_workspace_state", { state }),

  startTerminal: (cwd: string | null, cols: number, rows: number) =>
    invoke<void>("start_terminal", { cwd, cols, rows }),
  writeTerminal: (data: string) => invoke<void>("write_terminal", { data }),
  resizeTerminal: (cols: number, rows: number) =>
    invoke<void>("resize_terminal", { cols, rows }),

  runCodeFile: (filePath: string, workspaceRoot: string) =>
    invoke<number>("run_code_file", { filePath, workspaceRoot }),
  stopCodeFile: () => invoke<void>("stop_code_file"),
  formatWithLocalPrettier: (
    filePath: string,
    content: string,
    workspaceRoot: string
  ) =>
    invoke<PrettierResult>("format_with_local_prettier", {
      filePath,
      content,
      workspaceRoot,
    }),
  runDiagnostics: (filePath: string, content: string, workspaceRoot: string) =>
    invoke<DiagnosticItem[]>("run_diagnostics", {
      filePath,
      content,
      workspaceRoot,
    }),

  gitStatus: (workspaceRoot: string) =>
    invoke<GitStatusSummary>("git_status", { workspaceRoot }),
  gitInitRepo: (workspaceRoot: string) =>
    invoke<string>("git_init_repo", { workspaceRoot }),
  gitStageFile: (workspaceRoot: string, filePath: string) =>
    invoke<void>("git_stage_file", { workspaceRoot, filePath }),
  gitUnstageFile: (workspaceRoot: string, filePath: string) =>
    invoke<void>("git_unstage_file", { workspaceRoot, filePath }),
  gitDiscardFile: (workspaceRoot: string, filePath: string) =>
    invoke<void>("git_discard_file", { workspaceRoot, filePath }),
  gitCommit: (workspaceRoot: string, message: string) =>
    invoke<string>("git_commit", { workspaceRoot, message }),
  gitDiffFile: (workspaceRoot: string, filePath: string, staged: boolean) =>
    invoke<GitDiffResult>("git_diff_file", { workspaceRoot, filePath, staged }),
  gitListBranches: (workspaceRoot: string) =>
    invoke<string[]>("git_list_branches", { workspaceRoot }),
  gitCheckoutBranch: (
    workspaceRoot: string,
    branch: string,
    createNew: boolean
  ) => invoke<string>("git_checkout_branch", { workspaceRoot, branch, createNew }),
  gitPull: (workspaceRoot: string) =>
    invoke<string>("git_pull", { workspaceRoot }),
  gitPush: (workspaceRoot: string) =>
    invoke<string>("git_push", { workspaceRoot }),

  githubStartDeviceFlow: () => invoke<DeviceFlowStart>("github_start_device_flow"),
  githubPollDeviceFlow: (deviceCode: string) =>
    invoke<DeviceFlowPollResult>("github_poll_device_flow", { deviceCode }),
  githubGetProfile: () => invoke<GitHubProfile | null>("github_get_profile"),
  githubSignOut: () => invoke<void>("github_sign_out"),

  onFsChanged: (cb: () => void): Promise<UnlistenFn> => listen("fs-changed", cb),
  onPtyOutput: (cb: (chunk: string) => void): Promise<UnlistenFn> =>
    listen<string>("pty-output", (e) => cb(e.payload)),
  onOutputLog: (cb: (ev: OutputLogEvent) => void): Promise<UnlistenFn> =>
    listen<OutputLogEvent>("output-log", (e) => cb(e.payload)),
};
