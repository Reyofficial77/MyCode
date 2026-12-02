import { Copy, ExternalLink, Github, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ipc, isTauriEnv, openExternalUrl } from "../lib/ipc";
import type { DeviceFlowStart, GitHubProfile } from "../types";

interface GitHubLoginModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (profile: GitHubProfile) => void;
}

export function GitHubLoginModal({
  open,
  onClose,
  onAuthenticated,
}: GitHubLoginModalProps) {
  const [flow, setFlow] = useState<DeviceFlowStart | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setFlow(null);
      setStatusMsg(null);
      setErrorMsg(null);
      setCopied(false);
      return;
    }

    if (!isTauriEnv()) {
      setErrorMsg(
        "Login GitHub berjalan pada aplikasi desktop Tauri. Anda tetap dapat menggunakan seluruh fitur editor lokal tanpa login."
      );
      return;
    }

    let cancelled = false;
    setStatusMsg("Memulai GitHub OAuth Device Flow...");
    ipc
      .githubStartDeviceFlow()
      .then((res) => {
        if (cancelled) return;
        setFlow(res);
        setStatusMsg("Menunggu verifikasi di browser GitHub...");
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(String(err));
        setStatusMsg(null);
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !flow) return;
    const intervalMs = Math.max(flow.interval, 5) * 1000;
    const timer = window.setInterval(async () => {
      try {
        const res = await ipc.githubPollDeviceFlow(flow.deviceCode);
        if (res.status === "authorized" && res.profile) {
          window.clearInterval(timer);
          onAuthenticated(res.profile);
          onClose();
        } else if (res.status === "error") {
          window.clearInterval(timer);
          setErrorMsg(res.error || "Autentikasi GitHub gagal.");
          setStatusMsg(null);
        }
      } catch (err) {
        window.clearInterval(timer);
        setErrorMsg(String(err));
        setStatusMsg(null);
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [open, flow, onAuthenticated, onClose]);

  if (!open) return null;

  const handleCopyAndOpen = async () => {
    if (!flow) return;
    try {
      await navigator.clipboard.writeText(flow.userCode);
      setCopied(true);
    } catch {
      // Clipboard optional
    }
    await openExternalUrl(flow.verificationUri);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="github-modal-title"
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-[420px] bg-[#252526] border border-[#3C3C3C] rounded-[6px] shadow-[0_8px_24px_rgba(0,0,0,0.45)] p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Github className="w-4 h-4 text-[#E4E4E4]" />
            <h2
              id="github-modal-title"
              className="text-[16px] font-semibold text-[#E4E4E4]"
            >
              Masuk dengan GitHub (Opsional)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1 rounded text-[#9D9D9D] hover:bg-[#2A2D2E] hover:text-[#E4E4E4] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[12.5px] text-[#9D9D9D]">
          Masuk dengan GitHub memudahkan autentikasi clone, pull, dan push repositori
          privat. Token disimpan aman di Windows Credential Manager.
        </p>

        {flow && (
          <div className="flex flex-col gap-3">
            <div className="p-3 bg-[#1F1F1F] border border-[#2B2B2B] rounded flex items-center justify-between">
              <span className="font-mono text-[18px] font-semibold tracking-[0.14em] text-[#E4E4E4]">
                {flow.userCode}
              </span>
              <span className="text-[11px] text-[#4EC9B0]">
                {copied ? "Disalin" : "Kode Device"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyAndOpen()}
              className="h-[32px] px-3 rounded bg-[#0078D4] text-[#E4E4E4] text-[13px] font-medium hover:bg-[#1A8AD4] active:bg-[#005FA3] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Salin Kode &amp; Buka GitHub</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {statusMsg && <p className="text-[12px] text-[#9D9D9D]">{statusMsg}</p>}
        {errorMsg && (
          <p className="p-2.5 rounded bg-[rgba(241,76,76,0.14)] text-[12px] text-[#F14C4C]">
            {errorMsg}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-[28px] px-3 rounded border border-[#2B2B2B] text-[12px] text-[#CCCCCC] hover:bg-[#2A2D2E] cursor-pointer"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  );
}
