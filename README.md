# MyCode

**MyCode** adalah aplikasi desktop IDE *code editor* yang lengkap namun ringan, dibangun dengan backend native **Rust** (Tauri v2) untuk memberikan performa cepat, konsumsi memori rendah, dan integrasi langsung dengan lingkungan lokal Windows.

- Spesifikasi Produk: [PRD.md](./PRD.md)
- Panduan Desain: [DESIGN.md](./DESIGN.md)
- Peta Jalan Pengerjaan: [ROADMAP.md](./ROADMAP.md)
- Lisensi: [MIT License](./LICENSE)

## Fitur Utama (MVP)
Rincian spesifikasi dan *acceptance criteria* mengacu pada [PRD.md](./PRD.md#5-spesifikasi-fitur).
- **File Explorer (`F-01`):** Buka folder workspace lokal dengan manajemen file/folder dan *auto-refresh*.
- **Multi-Tab Code Editor (`F-02`):** Dukungan *syntax highlighting* multi-bahasa (Rust, JS/TS, Python, HTML, CSS, JSON, Markdown, dll.).
- **Error Lens (`F-03`):** Penanda dan pesan error/warning diagnostik langsung secara *inline* di baris kode.
- **Prettier (`F-04`):** Pemformatan kode otomatis manual maupun saat simpan.
- **Interpreter / Code Runner (`F-05`):** Eksekusi file kode langsung menggunakan runtime lokal.
- **Terminal PowerShell (`F-06`):** Terminal interaktif terintegrasi berbasis PTY PowerShell.
- **Panel Output (`F-07`):** Log hasil eksekusi interpreter, durasi, *exit code*, dan status formatter.
- **Git GUI / Source Control (`F-09`):** Status perubahan, *diff viewer*, *stage/unstage*, *commit*, *branch*, dan *pull/push*.
- **Login GitHub Opsional (`F-10`):** Autentikasi OAuth Device Flow tanpa wajib login untuk profil & *clone/pull/push* repo GitHub.

## Tech Stack & Struktur Folder
- **Backend / Core:** Rust, Tauri v2, `tokio`, `portable-pty`, `notify`, `serde`
- **Frontend UI:** TypeScript, Vite, CodeMirror 6, xterm.js
- **Target Build:** Windows Desktop (`.msi` / `.exe`)

```text
mycode/
├── PRD.md                 # Spesifikasi produk utama
├── ROADMAP.md             # Checklist fase pengerjaan
├── DESIGN.md              # (Menyusul) Desain visual & token UI
├── src/                   # Frontend UI (CodeMirror 6, xterm.js, layout)
│   ├── components/        # Explorer, Editor, Terminal, Output, StatusBar
│   ├── hooks/             # State workspace, tab, diagnostik
│   └── lib/               # Bridge IPC Tauri & ekstensi Error Lens
└── src-tauri/             # Backend Rust (Tauri v2)
    ├── Cargo.toml
    └── src/
        ├── main.rs        # Entry point aplikasi
        ├── fs_ops.rs      # Operasi file & file watcher
        ├── pty.rs         # Sesi PTY PowerShell
        ├── runner.rs      # Interpreter & Prettier process runner
        ├── diagnostics.rs # Engine diagnostik untuk Error Lens
        ├── git_ops.rs     # Operasi Git GUI (status, diff, commit, branch, sync)
        └── auth.rs        # Login GitHub opsional (OAuth Device Flow + keyring)
```

## Cara Menjalankan Lokal

### Prasyarat
- **Rust** (stable toolchain + Cargo)
- **Node.js** (v20+ LTS) & npm/pnpm
- **Windows WebView2** (sudah tersedia secara bawaan di Windows 10/11)
- *(Opsional untuk fitur Runner/Formatter)* Runtime bahasa yang ingin dijalankan (`python`, `node`, `cargo`) serta `prettier` di `PATH` atau terpasang secara lokal.

### Instalasi & Perintah
```powershell
# 1. Instal dependensi frontend
npm install

# 2. Jalankan mode pengembangan (Rust backend + Vite dev server)
npm run tauri dev

# 3. Build installer produksi (.msi / .exe)
npm run tauri build
```

> **Catatan Konfigurasi:** Pengaturan pengguna dan riwayat workspace disimpan otomatis di `%APPDATA%\MyCode\`. Untuk mengaktifkan fitur **Login GitHub (Opsional)** saat *development/build*, set variabel lingkungan `MYCODE_GITHUB_CLIENT_ID` dari GitHub OAuth App (Device Flow aktif). Token akses disimpan aman di Windows Credential Manager.
