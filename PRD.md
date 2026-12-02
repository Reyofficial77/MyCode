# PRD — MyCode

## 1. Ringkasan & Tujuan
- **Produk:** **MyCode** adalah aplikasi desktop IDE *code editor* yang lengkap namun ringan, dibangun dengan inti **Rust** untuk performa tinggi dan konsumsi memori rendah di sistem operasi Windows.
- **Masalah & Solusi:** IDE populer sering kali berat (konsumsi RAM > 500 MB dan waktu muat lambat), sementara editor teks sederhana tidak memiliki fitur produktivitas penting. MyCode menyatukan fitur inti pengembangan—Explorer, multi-bahasa, Error Lens, Prettier, Interpreter, Terminal PowerShell, dan Output—dalam satu aplikasi desktop ringan dengan backend native Rust.
- **Target Metrik Sukses:**
  - Waktu buka aplikasi (*cold start*) < 1,5 detik pada perangkat standar.
  - Konsumsi RAM saat *idle* (1 workspace terbuka) < 150 MB.
  - Latensi ketik di editor < 16 ms (60 FPS) pada file hingga 10.000 baris.
  - Pengguna dapat membuka folder, mengedit, memformat, dan menjalankan kode dalam <= 3 langkah dari layar awal.

## 2. Target Pengguna & Peran
Aplikasi dapat digunakan sepenuhnya secara lokal tanpa akun; login GitHub bersifat **opsional** untuk memudahkan autentikasi repositori GitHub.

| Peran | Deskripsi | Hak Akses Utama |
| --- | --- | --- |
| Pengguna Lokal (Default / Tanpa Login) | Siapa saja yang menulis, memformat, menjalankan kode, dan memakai Git lokal di komputer. | Akses penuh ke Explorer, Code Editor, Error Lens, Prettier, Interpreter, Terminal PowerShell, Output, dan Git GUI lokal. |
| Pengguna GitHub (Opsional) | Pengguna yang memilih masuk dengan akun GitHub melalui OAuth. | Seluruh akses Pengguna Lokal + autentikasi otomatis *pull/push/clone* repositori GitHub (termasuk repo privat) serta daftar cepat repositori milik akun. |

## 3. Ruang Lingkup (Scope)
- **In-Scope (MVP / P0):**
  - Membuka folder workspace lokal & manajemen file dasar di bilah sisi Explorer (buka, buat, rename, hapus file/folder).
  - Code editor multi-tab dengan *syntax highlighting* untuk bahasa populer (Rust, JavaScript/TypeScript, Python, HTML, CSS, JSON, Markdown, C/C++).
  - **Error Lens:** menampilkan pesan error/warning diagnostik secara *inline* di ujung baris kode terkait.
  - **Prettier (`esbenp.prettier-vscode` parity):** memformat dokumen/seleksi secara manual (`Shift+Alt+F`) maupun otomatis saat simpan (*format on save*), membaca konfigurasi proyek (`.prettierrc*`, `.prettierignore`, `package.json`), memprioritaskan Prettier lokal workspace dengan *fallback* Prettier bawaan, serta menampilkan indikator status di Status Bar.
  - **Interpreter / Code Runner:** menjalankan file kode aktif menggunakan runtime lokal yang terpasang (Python, Node.js, Rust/Cargo, PowerShell script) dan mengalirkan hasil ke panel Output.
  - **Terminal PowerShell:** terminal interaktif terintegrasi berbasis PTY PowerShell yang otomatis diarahkan ke direktori workspace aktif.
  - **Panel Output:** menampilkan stdout, stderr, waktu eksekusi, dan kode keluar (*exit code*) dari Interpreter maupun log Prettier.
  - **Git GUI (Source Control):** panel Source Control di bilah sisi kiri untuk melihat status perubahan file (*modified*, *untracked*, *staged*), *diff viewer* di area editor, *stage/unstage*, *commit*, *discard changes*, perpindahan *branch*, serta *pull/push* dasar.
  - **Login GitHub (Opsional):** autentikasi akun GitHub via OAuth Device Flow tanpa memaksa login, menyimpan token secara aman di Windows Credential Manager, menampilkan profil di UI, serta memudahkan *clone/pull/push* repo GitHub.
- **Out-of-Scope (Ditunda / Tidak Dikerjakan di MVP):**
  - Sistem plugin/marketplace ekstensi pihak ketiga.
  - *Step-by-step debugger* (breakpoint, watch variables, call stack).
  - Sinkronisasi pengaturan/ekstensi ke cloud atau kolaborasi real-time.
  - Remote SSH / Dev Containers.

## 4. Sitemap & Alur Utama
Aplikasi menggunakan tata letak **Single-Window Desktop Workbench** dengan 2 kondisi utama:

- **Tampilan / Area Antarmuka:**
  1. **Empty / Welcome State (Saat belum ada workspace):** Tombol "Open Folder" dan daftar *Recent Workspaces*.
  2. **Workbench Code Editor (Utama):**
     - **Top Bar / Header:** Nama workspace, tombol cepat (*Open Folder*, *Run Code*, *Format*, *Toggle Sidebar/Panel*), serta tombol/avatar akun GitHub (*Sign in with GitHub* — opsional).
     - **Kiri — Bilah Sisi (Explorer & Source Control / Git GUI):** Tab/ikon pengalih antara **Explorer** (pohon file & aksi CRUD) dan **Source Control** (daftar perubahan Git, *stage/unstage*, input pesan *commit*, *branch*, *sync/pull/push*).
     - **Tengah — Code Editor:** Tab file terbuka, nomor baris, *syntax highlighting*, *inline* Error Lens, indikator *unsaved changes*, serta *Diff Viewer* saat membuka file berubah dari panel Git.
     - **Tengah Bawah — Panel Bawah:** Tab **Terminal (PowerShell)** dan tab **Output** (dapat di-resize dan di-collapse).
     - **Status Bar (Paling Bawah):** Nama *branch* Git aktif (dapat diklik untuk ganti *branch*), bahasa aktif, posisi kursor (`Ln, Col`), jumlah error/warning, status Prettier.

- **Alur Inti Pengguna:**
  1. **Membuka Workspace & Mengedit:** `Buka MyCode → Klik Open Folder → Pilih direktori lokal → Explorer memuat pohon file → Klik file → File terbuka di tab Code Editor → Edit & Simpan (Ctrl+S)`.
  2. **Format & Diagnostik:** `Ketik kode → Error Lens menampilkan error/warning inline secara real-time → Tekan Shift+Alt+F (atau Save) → Prettier memformat kode & menampilkan status di Output/Status Bar`.
  3. **Menjalankan Kode:** `Buka file kode → Klik tombol Run (F5 / Ctrl+Alt+N) → Interpreter menjalankan file sesuai bahasa → Hasil stdout/stderr tampil di panel Output`.
  4. **Menggunakan Terminal:** `Buka tab Terminal di panel bawah → Sesi PowerShell aktif di direktori workspace → Jalankan perintah CLI langsung di dalam IDE`.
  5. **Mengelola Git via GUI:** `Buka tab Source Control di bilah sisi kiri → Klik file untuk meninjau Diff → Stage perubahan → Tulis pesan commit & klik Commit → Push/Pull atau ganti branch dari UI`.

## 5. Spesifikasi Fitur
| ID | Fitur | Prioritas | Deskripsi Singkat | Acceptance Criteria |
| --- | --- | --- | --- | --- |
| F-01 | Workspace & File Explorer | P0 | Bilah sisi kiri untuk memilih folder workspace dan mengelola struktur file/folder. | User dapat memilih folder via dialog OS, melihat pohon file secara *lazy/recursive*, membuat/rename/hapus file & folder, dan perubahan pada disk terpantau otomatis oleh *file watcher*. |
| F-02 | Multi-Tab Code Editor & Multi-Bahasa | P0 | Editor teks utama dengan dukungan banyak tab dan *syntax highlighting* otomatis berdasarkan ekstensi file. | User dapat membuka minimal 10 tab secara bersamaan, berpindah tab, melihat indikator file belum tersimpan (`●`), menyimpan dengan `Ctrl+S`, serta mendapatkan *syntax highlighting* akurat untuk minimal 8 bahasa (Rust, JS, TS, Python, HTML, CSS, JSON, Markdown). |
| F-03 | Error Lens (Inline Diagnostics) | P0 | Menampilkan pesan error/warning langsung di akhir baris kode dengan warna penanda (*gutter* & *inline text*). | Saat terdeteksi syntax error atau diagnostik linter/compiler (mis. JS/TS, JSON, Python, Rust), pesan singkat muncul *inline* di baris terkait dalam <= 500 ms setelah berhenti mengetik, dan hilang otomatis saat kode diperbaiki. |
| F-04 | Integrasi Prettier (`esbenp.prettier-vscode` parity) | P0 | Pemformatan kode otomatis (dokumen & seleksi) untuk JS/JSX/TS/TSX/JSON/HTML/CSS/SCSS/Markdown/YAML dengan pembacaan `.prettierrc*` & `.prettierignore`. | User dapat memformat dokumen (`Shift+Alt+F`), memformat teks terseleksi, atau mengaktifkan *Format on Save*; sistem otomatis memakai Prettier lokal workspace (`node_modules`) atau *fallback* ke Prettier bawaan, menghormati `.prettierignore`, menampilkan status (`✓`/`✗ Prettier`) di Status Bar, dan mencatat error sintaks di panel Output tanpa merusak isi file. |
| F-05 | Interpreter / Code Runner | P0 | Menjalankan file aktif langsung dari editor menggunakan runtime yang terpasang di OS. | User dapat menekan tombol Run untuk mengeksekusi file `.py`, `.js`, `.ts`, `.rs`, atau `.ps1`; proses dapat dihentikan paksa (*Stop*), dan jika runtime tidak ditemukan, sistem menampilkan panduan error yang jelas di panel Output. |
| F-06 | Terminal PowerShell Terintegrasi | P0 | Emulator terminal interaktif di panel bawah yang menjalankan `powershell.exe` / `pwsh.exe`. | Panel Terminal terbuka dengan *working directory* sesuai workspace aktif, mendukung input/output interaktif penuh (warna ANSI, panah riwayat, `Ctrl+C`), serta dapat di-clear atau di-restart. |
| F-07 | Panel Output | P0 | Tab log terpisah di panel bawah untuk hasil Interpreter dan formatter. | Setiap eksekusi Interpreter menampilkan stempel waktu, perintah yang dijalankan, *streaming* stdout/stderr, durasi, dan *exit code*; tersedia tombol *Clear Output*. |
| F-08 | Layout Resizable & Keyboard Shortcuts | P0 | Pengaturan ukuran panel kiri & bawah secara drag serta pintasan keyboard standar IDE. | User dapat mengubah lebar Explorer dan tinggi panel bawah dengan drag, menyembunyikan/menampilkan panel (`Ctrl+B` sidebar, ``Ctrl+` `` terminal), dan posisi/ukuran terakhir tersimpan lokal. |
| F-09 | Git GUI (Source Control) | P0 | Panel Source Control terintegrasi untuk status perubahan, *diff viewer*, *stage/unstage*, *commit*, *branch*, dan *pull/push*. | Pada workspace yang merupakan repositori Git, user dapat melihat daftar *Staged* & *Changes* dengan *badge* status (`M`/`U`/`D`), klik file untuk melihat *diff* di area editor, melakukan *stage/unstage/discard*, membuat *commit* dengan validasi pesan tidak kosong, berpindah/membuat *branch* dari Status Bar, serta menjalankan *pull/push* dengan log hasil/error di panel Output; jika bukan repo Git, tampil tombol *Initialize Repository*. |
| F-10 | Login GitHub (Opsional) | P0 | Autentikasi opsional akun GitHub (OAuth Device Flow) untuk profil & kemudahan *clone/pull/push* repo GitHub. | Aplikasi tetap berfungsi 100% tanpa login; saat user mengklik *Sign in with GitHub*, sistem membuka alur OAuth Device Flow di browser, menyimpan token secara aman di Windows Credential Manager (`keyring`), menampilkan avatar & username di Top Bar, mengizinkan *clone/pull/push* repo GitHub terautentikasi, dan tombol *Sign Out* menghapus token lokal sepenuhnya. |
| F-11 | Pencarian File & Teks (Quick Open / Find) | P1 | Pencarian teks di file aktif (`Ctrl+F`) dan pencarian cepat nama file di workspace (`Ctrl+P`). | User dapat mencari & mengganti teks di file aktif serta melompat ke file mana pun di workspace dalam < 200 ms. |
| F-12 | Pengaturan Pengguna (Settings UI) | P1 | Panel pengaturan untuk ukuran font, ukuran tab, *word wrap*, *format on save*, dan tema. | Perubahan pengaturan langsung diterapkan ke editor tanpa restart dan tersimpan persisten di file konfigurasi lokal. |
| F-13 | Dukungan LSP Penuh (Autocomplete & Go-to-Definition) | P2 | Integrasi *Language Server Protocol* (`rust-analyzer`, `pyright`, `tsserver`) untuk IntelliSense lanjutan. | Editor menampilkan saran autocomplete dan navigasi definisi saat language server tersedia di sistem. |

## 6. Model Data & Integrasi
Karena MyCode adalah aplikasi desktop lokal, seluruh data disimpan di disk lokal (direktori konfigurasi aplikasi OS, mis. `%APPDATA%\MyCode\`).

- **Entitas Konfigurasi Lokal (JSON):**
  - `AppSettings`: `{ fontSize: number, tabSize: number, wordWrap: boolean, formatOnSave: boolean, shellPath: string, theme: string }`
  - `WorkspaceState`: `{ recentFolders: string[], lastOpenedFolder: string | null, sidebarWidth: number, bottomPanelHeight: number }`
  - `DiagnosticItem`: `{ filePath: string, line: number, column: number, severity: "error" | "warning" | "info", message: string, source: string }`
  - `GitHubProfile` (opsional, non-sensitif): `{ login: string, name: string | null, avatarUrl: string }` *(access token disimpan terpisah di Windows Credential Manager, bukan di JSON)*
- **Integrasi Sistem (Native Rust Backend):**
  - **Filesystem & Watcher:** Pembacaan/penulisan file asinkron (`tokio::fs`) dan pemantauan perubahan direktori (`notify`).
  - **PTY Shell:** `portable-pty` untuk menjalankan sesi `pwsh.exe` atau fallback `powershell.exe`.
  - **Process Runner:** `tokio::process::Command` untuk menjalankan Interpreter (`python`, `node`, `cargo run` / `rustc`, `pwsh`) dengan *streaming* stdout/stderr ke frontend.
  - **Formatter & Diagnostics Bridge:** Resolusi Prettier ala `esbenp.prettier-vscode` (prioritas `node_modules/prettier` di workspace lalu *fallback* Prettier bundled, menghormati `.prettierrc*` & `.prettierignore`) serta parser/checker bahasa (mis. `rustc --error-format=json`, `python -m py_compile`, parser JS/TS/JSON) untuk menyuplai data ke Error Lens.
  - **Git Engine:** Operasi Git (`status`, `diff`, `add`, `reset`, `checkout`, `commit`, `branch`, `pull`, `push`, `init`) melalui crate `git2` dan/atau `git` CLI sistem (`tokio::process::Command`) untuk mendukung credential helper Windows.
  - **GitHub OAuth & API (Opsional):** Autentikasi via GitHub OAuth Device Flow (`reqwest`), penyimpanan token aman via crate `keyring` (Windows Credential Manager), dan integrasi kredensial untuk operasi Git remote.

## 7. Kebutuhan Non-Fungsional & Tech Stack
- **Tech Stack:**
  - **Core & Desktop Runtime:** Rust + **Tauri v2** (menggunakan WebView2 bawaan Windows agar ukuran installer kecil & memori jauh lebih ringan dibanding Electron).
  - **Rust Crates Utama:** `tauri`, `tokio`, `serde` / `serde_json`, `portable-pty`, `notify`, `ignore` (menghormati `.gitignore` saat memuat Explorer).
  - **Frontend UI (Ringan):** TypeScript + Vite + CodeMirror 6 (editor modular ringan + ekstensi custom Error Lens) + xterm.js (tampilan terminal PowerShell).
  - **Target Distribusi / Deployment:** Installer desktop Windows (`.msi` / `.exe` NSIS) melalui `tauri build`.
- **Standar Kualitas:**
  - **Responsivitas Layout:** Mendukung ukuran jendela desktop minimal `1024x640` hingga layar lebar `4K` tanpa elemen tumpang tindih.
  - **Aksesibilitas:** Navigasi penuh menggunakan keyboard, rasio kontras teks & Error Lens minimal **WCAG AA** (4.5:1), fokus indikator jelas.
  - **Keamanan:** Validasi *canonical path* untuk operasi file di dalam workspace, pencegahan *command injection* saat memanggil interpreter/formatter (argumen dilewatkan sebagai array, bukan string shell mentah), dan pembatasan Tauri IPC capability hanya ke command terdaftar.
  - **Keandalan:** File yang belum disimpan memunculkan konfirmasi sebelum menutup tab/aplikasi; proses interpreter yang macet dapat dihentikan (*kill process tree*) dari panel Output.
