# ROADMAP — MyCode

Peta jalan pengerjaan **MyCode** berbasis spesifikasi di [PRD.md](./PRD.md).

## Fase 1 — Setup & Fondasi
- [x] Inisialisasi proyek Rust + Tauri v2 dengan frontend Vite + TypeScript.
- [x] Konfigurasi token visual dan sistem tata letak dari `DESIGN.md` (setelah tahap `zero-design`).
- [x] Implementasi kerangka layout utama: Top Bar, bilah sisi kiri (Explorer), area tengah (Editor), panel bawah (Terminal & Output), dan Status Bar (`F-08`).
- [x] Setup penyimpanan lokal untuk `AppSettings` dan `WorkspaceState` di `%APPDATA%\MyCode\`.

## Fase 2 — Fitur Inti (MVP / P0)
- [x] **`F-01` Workspace & File Explorer:** Dialog pilih folder, pohon file lokal, CRUD file/folder, dan *file watcher* (`notify`).
- [x] **`F-02` Multi-Tab Code Editor & Multi-Bahasa:** Integrasi CodeMirror 6, manajemen tab, simpan file (`Ctrl+S`), indikator *unsaved*, dan *syntax highlighting* minimal 8 bahasa.
- [x] **`F-06` Terminal PowerShell Terintegrasi:** Backend `portable-pty` untuk `pwsh`/`powershell` + integrasi `xterm.js` di panel bawah.
- [x] **`F-07` Panel Output:** Tab Output dengan *streaming* stdout/stderr, stempel waktu, durasi, *exit code*, dan tombol Clear.
- [x] **`F-05` Interpreter / Code Runner:** Eksekusi file aktif (Python, Node.js, Rust, PowerShell) dari Rust `tokio::process` beserta tombol Stop.
- [x] **`F-04` Integrasi Prettier:** Format dokumen aktif (`Shift+Alt+F` & opsi *format on save*) serta pelaporan error ke Output.
- [x] **`F-03` Error Lens:** Engine diagnostik bahasa + dekorasi *inline* di baris kode pada CodeMirror 6.
- [x] **`F-08` Layout Resizable & Shortcuts:** Drag resize sidebar/panel bawah dan pintasan keyboard standar IDE.
- [x] **`F-09` Git GUI (Source Control):** Panel Source Control, *diff viewer*, *stage/unstage/discard*, *commit*, *branch switcher*, dan *pull/push*.
- [x] **`F-10` Login GitHub (Opsional):** Alur OAuth Device Flow, penyimpanan token di Windows Credential Manager (`keyring`), tampilan profil, dan integrasi kredensial Git remote.

## Fase 3 — Polish, QA & Deployment
- [ ] Pengujian performa: verifikasi *cold start* < 1,5 detik, RAM *idle* < 150 MB, dan respons editor pada file 10.000 baris.
- [ ] Audit aksesibilitas (navigasi keyboard & kontras warna WCAG AA termasuk teks *inline* Error Lens).
- [ ] Audit keamanan: validasi path workspace, sanitasi argumen process runner, dan pembatasan Tauri capabilities.
- [ ] Konfirmasi penyimpanan sebelum menutup tab/aplikasi saat ada perubahan belum tersimpan.
- [ ] Build & uji installer Windows (`.msi` / `.exe`) melalui `npm run tauri build`.

## Fase 4 — Pasca-MVP (P1 / P2)
- [ ] **`F-11` Pencarian File & Teks (P1):** *Quick Open* (`Ctrl+P`) dan Find/Replace di file aktif (`Ctrl+F`).
- [ ] **`F-12` Pengaturan Pengguna (P1):** Halaman/modal Settings untuk font, tab size, *word wrap*, *format on save*, dan tema.
- [ ] **`F-13` Dukungan LSP Penuh (P2):** Integrasi *Language Server Protocol* untuk autocomplete dan *Go-to-Definition*.
