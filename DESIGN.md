# DESIGN - MyCode IDE

Dokumen sistem desain untuk aplikasi desktop **MyCode** berdasarkan [PRD.md](./PRD.md). Mengadopsi estetika **VS Code Dark Modern** yang minimalis, tenang, dan berfokus penuh pada keterbacaan kode.

- **Referensi Utama:** Visual Studio Code (Dark Modern)
- **Tema:** Dark Mode
- **Styling:** Tailwind CSS (CSS variables untuk token semantik)
- **Animasi:** Nonaktif / instan (`transition-none`, tanpa animasi dekoratif untuk performa maksimal)
- **Prioritas Layar:** Desktop-first (Windows `1024x640` hingga `4K`)
- **File Figma Terkait:** [MyCode IDE - Workbench & Design System](https://www.figma.com/design/FylsEnssVAuoLAJpYRdMLH)

---

## 1. Token Warna (Proporsi 60-30-10)

Menggunakan *tinted charcoal* (bukan hitam murni `#000000` atau putih murni `#FFFFFF`) untuk mengurangi kelelahan mata pada sesi koding panjang. Warna aksen dibatasi hanya pada tombol utama, indikator tab/navigasi aktif, dan *focus ring*.

| Kategori | Token CSS | Hex | Penggunaan | Proporsi |
| --- | --- | --- | --- | --- |
| Latar Utama (Chrome) | `--bg-chrome` | `#181818` | Title Bar, Activity Bar, Sidebar (Explorer & Git), Panel Header, Status Bar | 60% |
| Permukaan Editor | `--bg-editor` | `#1F1F1F` | Area Code Editor, Terminal/Output body, Tab aktif | 30% |
| Permukaan Terangkat | `--bg-elevated` | `#252526` | Modal, dropdown, context menu, input field | 30% |
| Hover Permukaan | `--bg-hover` | `#2A2D2E` | Hover item pohon file, tab non-aktif, tombol ghost | 30% |
| Item Terpilih | `--bg-selected` | `#37373D` | Baris file aktif di Explorer / Source Control | 30% |
| Border Hairline | `--border-subtle` | `#2B2B2B` | Pemisah antar panel `1px` dan garis tepi input/modal | 30% |
| Teks Utama | `--text-primary` | `#CCCCCC` | Teks UI default, isi kode standar (kontras `10.4:1` di `#1F1F1F`) | - |
| Teks Terang | `--text-bright` | `#E4E4E4` | Judul tab aktif, judul modal, label tombol primer | - |
| Teks Sekunder | `--text-secondary` | `#9D9D9D` | Nomor baris, tab non-aktif, label metadata (kontras `6.5:1` di `#181818`) | - |
| Teks Redup | `--text-muted` | `#6E7681` | State *disabled*, placeholder input, ikon tidak aktif | - |
| Aksen Primer | `--accent-primary` | `#0078D4` | Tombol CTA (Run, Open Folder, Commit), border atas tab aktif, indikator Activity Bar, *focus ring* | 10% |
| Aksen Hover | `--accent-hover` | `#1A8AD4` | State hover tombol primer | 10% |
| Aksen Active | `--accent-active` | `#005FA3` | State klik/tekan tombol primer | 10% |

### Warna Semantik (Diagnostik, Error Lens, Git, Prettier)

| Peran | Token CSS | Hex | Latar Inline / Badge | Penggunaan |
| --- | --- | --- | --- | --- |
| Error | `--semantic-error` | `#F14C4C` | `rgba(241, 76, 76, 0.14)` | Error Lens baris error, *gutter dot*, Git Deleted (`D`), status `✗ Prettier` |
| Warning | `--semantic-warning` | `#CCA700` | `rgba(204, 167, 0, 0.14)` | Error Lens baris warning, peringatan non-fatal |
| Sukses / Added | `--semantic-success` | `#4EC9B0` | `rgba(78, 201, 176, 0.14)` | Status `✓ Prettier`, Git Untracked/Added (`U`/`A`), exit code `0` |
| Git Modified | `--semantic-modified` | `#E2C08D` | `rgba(226, 192, 141, 0.14)` | Badge file berubah (`M`) di Explorer & Source Control |
| Diff Added Line | `--diff-add-bg` | `rgba(78, 201, 176, 0.12)` | - | Baris tambahan di Diff Viewer (`F-09`) |
| Diff Removed Line | `--diff-del-bg` | `rgba(241, 76, 76, 0.12)` | - | Baris terhapus di Diff Viewer (`F-09`) |

### Palet Syntax Highlighting (VS Code Dark+ Calm)

| Token | Hex | Elemen Bahasa |
| --- | --- | --- |
| `--syn-keyword` | `#569CD6` | `fn`, `let`, `const`, `def`, `struct`, `class` |
| `--syn-control` | `#C586C0` | `if`, `else`, `match`, `return`, `async`, `await`, `import` |
| `--syn-string` | `#CE9178` | String literal, path |
| `--syn-function` | `#DCDCAA` | Nama fungsi dan method |
| `--syn-type` | `#4EC9B0` | Tipe data, trait, interface |
| `--syn-number` | `#B5CEA8` | Angka dan konstanta numerik |
| `--syn-comment` | `#6A9955` | Komentar kode |

---

## 2. Tipografi, Spacing & Elevasi

### Skala Tipografi
- **Font UI:** `'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif`
- **Font Kode & Terminal:** `'JetBrains Mono', 'Cascadia Code', Consolas, monospace`

| Peran | Font | Ukuran | Weight | Line-Height | Penggunaan |
| --- | --- | --- | --- | --- | --- |
| Modal / Welcome Title | UI | `18px` | `600` | `24px` | Judul Welcome State, judul modal GitHub OAuth |
| Section / Sidebar Header | UI | `11px` | `600` | `16px` | Header `EXPLORER`, `SOURCE CONTROL` (uppercase, tracking `0.04em`) |
| UI Body / Tree Item / Tab | UI | `13px` | `400` / `500` | `20px` | Nama file, label tab, tombol, input pesan commit |
| Status Bar / Caption | UI | `12px` | `400` | `16px` | Branch Git, `Ln/Col`, `✓ Prettier`, counter error |
| Code Editor & Terminal | Mono | `13.5px` | `400` | `21px` (`1.55`) | Isi kode di CodeMirror 6 & output di xterm.js |
| Error Lens Inline | Mono | `12px` | `400` | `20px` | Pesan error/warning inline di ujung baris kode |

### Sistem Spacing, Radius & Shadow
- **Skala Jarak (kelipatan `4px`):** `4px` (`space-1`), `8px` (`space-2`), `12px` (`space-3`), `16px` (`space-4`), `24px` (`space-6`).
- **Border Radius:**
  - `0px`: Panel utama, tab bar, status bar, pembatas workbench.
  - `4px`: Tombol, input teks, badge status, item dropdown.
  - `6px`: Modal dialog, popover, context menu.
- **Elevasi & Border:**
  - Semua panel dan kartu menggunakan desain **flat** dengan *hairline border* `1px solid #2B2B2B` (tanpa drop shadow).
  - Shadow hanya dipakai pada elemen melayang (modal, dropdown, context menu): `0 8px 24px rgba(0, 0, 0, 0.45)` + border `1px solid #3C3C3C`.

---

## 3. Struktur Layout Workbench & Breakpoint

Aplikasi menggunakan tata letak **Single-Window Desktop Grid** tanpa *horizontal overflow* (`overflow-hidden` pada root `100vw x 100vh`).

```text
+-----------------------------------------------------------------------+
| Top Bar (36px) : MyCode | workspace | [Open] [Format] [Run] | [GitHub]|
+-----+--------------+--------------------------------------------------+
| Act | Left Sidebar | Tab Bar (35px) : main.rs * | App.tsx | Cargo.toml|
| Bar | (240px)      +--------------------------------------------------+
| 44px| Explorer /   |                                                  |
|     | Source Ctrl  |           Code Editor / Diff Viewer              |
|     | (Git GUI)    |           (flex-1, CodeMirror 6)                 |
|     |              +--------------------------------------------------+
|     |              | Panel Tabs (32px): Terminal (PowerShell) | Output|
|     |              | Bottom Panel (220px, resizable 120px - 480px)    |
+-----+--------------+--------------------------------------------------+
| Status Bar (24px) : main | 1E 1W | Ln 14, Col 28 | UTF-8 | Rust | ✓Pr |
+-----------------------------------------------------------------------+
```

| Area | Dimensi Default | Batas Resize | Landmark Semantik |
| --- | --- | --- | --- |
| Top Bar | Tinggi `36px`, lebar `100%` | Tetap | `<header>` |
| Activity Bar | Lebar `44px`, tinggi sisa | Tetap | `<nav aria-label="Workbench Views">` |
| Left Sidebar | Lebar `240px` | `180px` - `420px` (toggle `Ctrl+B`) | `<aside aria-label="Sidebar">` |
| Center Editor | `flex-1` (min `480px`) | Dinamis | `<main>` |
| Bottom Panel | Tinggi `220px` | `120px` - `480px` (toggle ``Ctrl+` ``) | `<section aria-label="Terminal and Output">` |
| Status Bar | Tinggi `24px`, lebar `100%` | Tetap | `<footer>` |

### Breakpoint Desktop
- **Compact Desktop (`1024px - 1279px`):** Lebar default sidebar `210px`, tinggi panel bawah `190px`, tombol Top Bar menggunakan ikon + tooltip untuk menghemat ruang.
- **Standard Desktop (`1280px - 1919px`):** Ukuran default di tabel atas.
- **Wide / 4K (`>= 1920px`):** Area editor mengembang penuh; modal tetap dibatasi `max-width: 480px` agar fokus dan nyaman dibaca.

### Variasi Kondisi Tampilan
1. **Welcome / Empty State:** Ditampilkan di area `<main>` saat belum ada workspace terbuka. Tata letak rata kiri yang tenang berisi judul `MyCode`, dua aksi primer nyata (**Buka Folder Workspace**, **Masuk dengan GitHub (Opsional)**), dan daftar *Recent Workspaces* berbentuk daftar *hairline* tipis.
2. **Source Control (Git GUI) View:** Saat ikon Git di Activity Bar aktif, Sidebar menampilkan input pesan commit, tombol primer **Commit**, tombol sekunder **Pull** / **Push**, serta dua grup collapsible: **Staged Changes** dan **Changes** (dengan badge `M`/`U`/`D`). Klik file membuka **Diff Viewer** *side-by-side* atau *inline* di area `<main>`.
3. **Modal GitHub OAuth Device Flow:** Dialog melayang (`420px`) menampilkan kode perangkat 8 karakter dalam kotak monospace, tombol **Salin Kode & Buka GitHub**, indikator menunggu verifikasi, serta tombol **Batal**.

---

## 4. Spesifikasi Komponen & Status Interaksi

Seluruh interaksi bersifat **instan** (`transition: none`) sesuai preferensi tanpa animasi.

| Komponen | Default | Hover | Active / Selected | Focus-Visible | Disabled |
| --- | --- | --- | --- | --- | --- |
| **Primary Button** (Run, Commit, Open Folder) | Bg `#0078D4`, text `#E4E4E4`, height `28px`, px `12px`, radius `4px` | Bg `#1A8AD4` | Bg `#005FA3` | `outline: 2px solid #0078D4; outline-offset: 2px` | Bg `#2B2B2B`, text `#6E7681`, `cursor-not-allowed` |
| **Secondary / Ghost Button** (Format, Clear, Pull/Push) | Bg `transparent`, text `#CCCCCC`, border `1px solid #2B2B2B` | Bg `#2A2D2E`, text `#E4E4E4` | Bg `#37373D` | `outline: 1px solid #0078D4` | Text `#6E7681`, border `#252526` |
| **Activity Bar Icon** | `44x44px`, ikon `#858585` | Ikon `#E4E4E4` | Ikon `#E4E4E4` + border kiri `2px solid #0078D4` | `outline: 1px solid #0078D4; outline-offset: -2px` | - |
| **Explorer / Git Row** | Tinggi `24px`, px `8px`, text `#CCCCCC` | Bg `#2A2D2E` | Bg `#37373D`, text `#E4E4E4` | `outline: 1px solid #0078D4; outline-offset: -1px` | - |
| **Editor Tab** | Tinggi `35px`, bg `#181818`, text `#9D9D9D`, border kanan `1px solid #2B2B2B` | Bg `#1F1F1F`, text `#CCCCCC` | Bg `#1F1F1F`, text `#E4E4E4`, border atas `2px solid #0078D4` | `outline: 1px solid #0078D4; outline-offset: -2px` | - |
| **Text Input** (Commit msg, Rename file) | Bg `#252526`, border `1px solid #3C3C3C`, text `#E4E4E4`, radius `4px` | Border `#4F4F4F` | - | Border `#0078D4` | Bg `#1E1E1E`, text `#6E7681` |

### Status Umpan Balik Khusus
- **Error Lens Inline (`F-03`):** Baris error diberi latar `rgba(241, 76, 76, 0.14)`, teks pesan inline `#F14C4C` muncul `16px` setelah karakter terakhir baris kode (terpotong elipsis jika melewati lebar viewport, tooltip penuh saat hover). Baris warning memakai warna `#CCA700` dengan latar `rgba(204, 167, 0, 0.14)`.
- **Validasi Input & Error Form:** Input pesan commit kosong atau nama file tidak valid menampilkan border `#F14C4C` dan pesan error spesifik tepat di bawah kolom input (mis. `Pesan commit tidak boleh kosong`).
- **Status Prettier (`F-04`) di Status Bar:** `✓ Prettier` (`#4EC9B0`) saat berhasil, `✗ Prettier` (`#F14C4C`) saat gagal/error sintaks; mengklik indikator langsung membuka tab **Output**.
- **Fallback Gagal (Runtime / Git / GitHub):** Jika runtime bahasa, Git CLI, atau koneksi GitHub tidak tersedia, panel **Output** atau banner ringkas di panel terkait menampilkan pesan aksi nyata (mis. `Python tidak ditemukan di PATH. Pastikan Python terpasang lalu coba lagi`) tanpa memblokir editor.

---

## 5. Aksesibilitas & Standar Kualitas

1. **Kontras WCAG AA:** Seluruh pasangan teks dan latar belakang memenuhi rasio kontras minimal `4.5:1` (`#CCCCCC` pada `#1F1F1F` = `10.4:1`, `#E4E4E4` pada `#0078D4` = `4.6:1`, `#9D9D9D` pada `#181818` = `6.5:1`).
2. **Navigasi Keyboard Penuh:** Semua tombol, tab, daftar Explorer, Source Control, dan modal dapat dijangkau dengan `Tab` / panah arah, serta pintasan standar (`Ctrl+S`, `Ctrl+B`, ``Ctrl+` ``, `Shift+Alt+F`, `F5`).
3. **Target Klik Nyaman:** Tombol aksi utama di Activity Bar berukuran `44x44px`; tombol toolbar minimal `28px` dengan area klik jelas; daftar pohon file menggunakan baris penuh (*full-row click target*).
4. **Kepatuhan Anti-AI-Slop:** Bebas karakter em dash, bebas *radial glow*, bebas gradien neon, bebas bayangan kartu generik, dan seluruh label tombol memakai teks aksi spesifik (*Buka Folder*, *Jalankan Kode*, *Format Dokumen*, *Commit*, *Masuk dengan GitHub*).
