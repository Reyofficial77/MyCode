export interface FileEntry {
  name: string;
  path: string;
  isDir: boolean;
  children?: FileEntry[] | null;
}

export interface AppSettings {
  fontSize: number;
  tabSize: number;
  wordWrap: boolean;
  formatOnSave: boolean;
  shellPath: string;
  theme: string;
}

export interface WorkspaceState {
  recentFolders: string[];
  lastOpenedFolder: string | null;
  sidebarWidth: number;
  bottomPanelHeight: number;
  settings: AppSettings;
}

export interface OpenTab {
  path: string;
  name: string;
  content: string;
  savedContent: string;
  language: string;
}

export interface DiagnosticItem {
  filePath: string;
  line: number;
  column: number;
  severity: "error" | "warning" | "info";
  message: string;
  source: string;
}

export interface OutputLogEvent {
  stream: "stdout" | "stderr" | "system";
  text: string;
}

export interface PrettierResult {
  formatted: string | null;
  usedLocal: boolean;
  ignored: boolean;
  error: string | null;
}

export interface GitFileStatus {
  path: string;
  status: string;
  staged: boolean;
}

export interface GitStatusSummary {
  isRepo: boolean;
  branch: string;
  staged: GitFileStatus[];
  changes: GitFileStatus[];
}

export interface GitDiffResult {
  filePath: string;
  diff: string;
}

export interface DeviceFlowStart {
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  expiresIn: number;
  interval: number;
}

export interface GitHubProfile {
  login: string;
  name: string | null;
  avatarUrl: string;
}

export interface DeviceFlowPollResult {
  status: "pending" | "authorized" | "error";
  profile: GitHubProfile | null;
  error: string | null;
}
