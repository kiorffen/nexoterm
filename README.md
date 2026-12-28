<p align="center">
  <img src="./public/logo.png" width="110" height="110" alt="NexoTerm Logo" />
</p>

<h1 align="center">NexoTerm</h1>

<p align="center">
  <strong>A featherweight, extensible modern terminal with a built-in developer toolbox.</strong>
</p>

<p align="center">
  Built with <strong>Tauri v2 (Rust)</strong> · <strong>React 19</strong> · <strong>TypeScript</strong> · <strong>xterm.js</strong>
</p>

<p align="center">
  <strong>English</strong> | <a href="./README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="https://github.com/kiorffen/nexoterm/releases"><img src="https://img.shields.io/github/v/release/kiorffen/nexoterm?style=flat-square&color=38bdf8" alt="Release" /></a>
  <img src="https://img.shields.io/badge/macOS%20DMG-2.53%20MiB-34d399?style=flat-square" alt="Bundle Size" />
  <img src="https://img.shields.io/badge/Built--in%20Tools-20-fbbf24?style=flat-square" alt="20 Built-in Tools" />
  <img src="https://img.shields.io/badge/Hot--Exit%20Editor-CodeMirror%206-c084fc?style=flat-square" alt="Hot-Exit Editor" />
  <img src="https://img.shields.io/badge/Tauri%20v2-Rust-f97316?style=flat-square" alt="Tauri v2" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-a78bfa?style=flat-square" alt="MIT License" /></a>
</p>

---

## Why NexoTerm?

Most modern web-tech terminals (like Electron-based emulators) ship an entire Chromium & Node.js runtime, resulting in **150–200+ MB** installers and **200–450+ MB** idle RAM usage. Meanwhile, pure minimal terminals lack the rich visual workflows developers use every day.

**NexoTerm bridges both worlds** — near-native speed and tiny memory footprint powered by Rust, paired with a modern React UI and an integrated **Developer Side-Drawer Toolbox** so you never have to leave your terminal for everyday inspection tasks.

### Resource Efficiency vs. Typical Electron Terminals

| Metric | **NexoTerm (Tauri v2 + Rust)** | Typical Electron Terminals (Tabby / Hyper) |
| :--- | :--- | :--- |
| **macOS DMG Installer** | **~2.53 MiB** (`.app` ~4.5 MiB) | ~130 – 200+ MiB |
| **Idle Memory (RAM)** | **~40 – 80 MiB** | ~200 – 450+ MiB |
| **Cold Startup** | **Sub-second (instant)** | ~1.5 – 4 s |
| **PTY Engine** | Native Rust `portable-pty` + binary IPC `Channel` | Node.js `node-pty` (C++ native addon) |
| **Rendering** | `xterm.js` 6.0 WebGL GPU acceleration (auto fallback) | `xterm.js` inside bundled Chromium |

---

## Quick Install (macOS Apple Silicon)

### Option 1: One-Line Installer (Recommended — No Gatekeeper Warning)
Automatically downloads the latest DMG from GitHub Releases, installs `NexoTerm.app` to `/Applications`, and clears the macOS download quarantine flag:

```bash
curl -fsSL https://raw.githubusercontent.com/kiorffen/nexoterm/main/install.sh | bash
```

### Option 2: Manual DMG Download
1. Download the latest `NexoTerm_*_aarch64.dmg` from [GitHub Releases](https://github.com/kiorffen/nexoterm/releases/latest) and drag **NexoTerm** into **Applications**.
2. Because this open-source build is not notarized with a paid Apple Developer ID, macOS may show **"NexoTerm is damaged and can't be opened"** when downloaded via a browser. This is normal Gatekeeper quarantine behavior — run once in Terminal to fix permanently:
   ```bash
   xattr -cr /Applications/NexoTerm.app
   ```

---

## Key Highlights

### 1. Built-in File Explorer with Two-Way Terminal Sync (`⌘E` / `Ctrl+E`)
Toggle a sleek resizable left sidebar that coexists cleanly alongside the terminal and right-hand Toolbox (creating a true 3-pane workspace):
- **Two-Way Directory Sync**: Jump the active terminal directly into any browsed folder (`cd`), open a new tab at that directory, or pull the active shell's live working directory back into the explorer (`⌖`) without touching your `.zshrc`.
- **Rapid Directory Navigation**: Editable breadcrumb address bar (supports `~/` expansion), Back/Forward history, a clean grouped **★ Bookmarks & System Locations** matte popover synced with `⌘K` Command Palette for instant terminal `cd`, quick filter, `.*` dotfiles toggle, and **creation/modification timestamp inspection** (switch right column between `Size / Modified / Created`, auto-linked with sorting, plus zero-shift hover status footer & full timestamps in preview).
- **Instant Preview & Toolbox Handoff**: Preview code, configs, logs, and images (PNG/JPG/WebP/SVG) inline; send any `.json` file straight into the right-hand **JSON Serialization Analyzer** in one click, or insert safely-quoted paths (`↵`) into your shell cursor.
- **Safe File Operations**: **Copy, Cut & Paste files/folders (`⌘C` / `⌘X` / `⌘V`)** synced directly with the native OS file clipboard (paste straight to/from Finder, Desktop, or chat apps, with smart `copy` collision naming & cross-volume move fallback), create folders, rename inline, reveal in Finder/Explorer, open with default app, and safely move items to the OS Trash with confirmation.

### 2. Built-in 20-in-1 Toolbox & Customizable Launcher (`⌘J` / `Ctrl+J`)
Slide open a resizable side drawer right next to your active terminal (plus one-click wide-screen mode `⤢`). Powered by a unified **`ToolRegistry`** architecture featuring a **`⊞ All (20)` Launcher** (fuzzy search + 5 category pills + 2-column matte grid) and **★ Pinned Top Bar** (pin up to 5 favorite tools, synced with `⌘K` Command Palette):
- **Network (5 Tools)**:
  - **Local Port & Process Inspector**: Native Rust enumeration of listening TCP ports, PIDs, bind addresses & full command lines — filter dev ports, inspect in terminal (`lsof`), and safely terminate processes (`SIGTERM` / `SIGKILL` with inline confirmation).
  - **DNS & SSL/TLS Inspector**: Dual-source DoH (`AliDNS` + `Cloudflare`) for `A / AAAA / CNAME / MX / TXT / NS` records paired with live TLS handshake inspection (expiry countdown, issuer, protocol, cipher & SAN domains).
  - **IP Purity & Multi-Exit Diagnostics**: Parallel exit-route probing, **0–100 Purity Ring Score**, residential vs. IDC detection, ASN/ISP/geo breakdown & 6-point risk matrix.
  - **Domain WHOIS Lookup**: Rust dual-track **RDAP (HTTPS) + native TCP port 43 WHOIS fallback**, root-domain extraction from URLs, expiry countdown, DNSSEC & NS records.
  - **CIDR Subnet Calculator**: IPv4 range, broadcast, netmask/wildcard, binary bit view, usable host count & instant IP-in-CIDR membership check.
- **Encoding & Serialization (4 Tools)**:
  - **JSON Serialization Analyzer**: Auto-unescape double-serialized log strings (`\"...\"`), format/minify/sort keys & collapsible Tree View with one-click JSONPath copy.
  - **JWT Inspector & Verifier**: 100% local Header/Payload decoding, live `exp` expiration countdown & Web Crypto `HS256 / HS384 / HS512` signature verification.
  - **URL Encode / Decode**: Dual `encodeURIComponent` / `encodeURI` modes, swap & auto-parsed Query Parameters key-value table.
  - **Base64 Encode / Decode**: Full UTF-8 support, URL-Safe toggle, swap & inline preview for `data:image/...` Data URIs.
- **Developer (5 Tools)**:
  - **Text / JSON Smart Diff**: **Side-by-Side (split) & Unified** view modes with **inline character-level change highlighting**, **one-click JSON key-sorted normalization**, collapsible input area, unchanged-block folding & ignore-whitespace filter.
  - **Cron Expression Studio**: Standard 5-field & 6-field (seconds) human-readable translation, presets & next 10 run timestamps (Local / UTC).
  - **Hash / Password & UUID Kit**: Local `MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512 / HMAC-SHA256`, CSPRNG strong password generator, **UUID v4 & UUID v7** and 256-bit hex secrets.
  - **Regex Lab**: Real-time match highlighting, capture-group table, `g/i/m/s` flags & built-in common pattern templates.
  - **Unix Timestamp Converter**: Live ticking clock, auto-detection of 10/13/16-digit precision, multi-timezone breakdown & reverse date parsing.
- **Finance (4 Tools)**:
  - **China Income Tax Calculator**: 1–12 month cumulative withholding breakdown (highlighting bracket-jump months), quick special-deduction toggles & Year-End Bonus tax comparison.
  - **Loan & Compound Calculator**: Equal-payment vs. equal-principal mortgage comparison, **early repayment interest-savings simulator**, plus compound DCA growth tracker.
  - **Major Currency Exchange Rates**: Dual-source Rust mid-market rates (`open.er-api.com` + ECB `frankfurter.app`, 30-min cache + offline fallback) across **12 major currencies**.
  - **BIN Prefix Lookup**: Offline + Rust HTTP (`binlist.net`) lookup for public 6–8 digit card prefixes. Never stores full card numbers.
- **Life & Travel (2 Tools)**:
  - **World Clock (5 Custom Cities)**: Defaults to **Shanghai, Singapore, Los Angeles, Washington D.C. & London** with automatic DST detection, 50+ persisted city picker & cross-timezone comparison scrubber (`-12h ~ +12h`).
  - **China Visa-Free Directory**: Dual-view reference covering **Chinese Passport Outbound** (62 mutual/unilateral/VOA/eVisa destinations) and **Inbound to China** (50-country 30-day unilateral + 57-country 240h transit visa-free).

### 3. Sublime-Style Bottom Multi-Tab Editor with Hot Exit (`⌘⇧E` / `Ctrl+Shift+E`)
A full-width, resizable bottom drawer powered by lightweight **CodeMirror 6** — coexists cleanly alongside the left File Explorer, center Terminal, and right 20-in-1 Toolbox (true 4-way workspace):
- **Sublime Hot Exit Auto-Recovery**: Every edit is atomically persisted after 350ms via Rust (`.tmp` + `sync_all` + atomic `rename`) into `scratchpad/session.json`. Even after a force-quit or crash, all untitled drafts, unsaved disk edits, active tab, language mode, and drawer height are 100% restored on relaunch.
- **Zero-Friction Recently Closed Trash (`⌘⇧T`)**: Closing any tab with content silently archives it into a persistent **Recently Closed** history (up to 20 entries, survives restarts) with a 5.5s inline Undo bar and one-click restore; closing the last tab automatically collapses the drawer and resets cleanly to `Untitled-1`.
- **Developer-Grade Editing & Workspace Handoff**: Line numbers, bracket matching, **`⌘D` multi-cursor**, **`⌘F` find & replace**, word wrap toggle, and **11 syntax highlighters** (Plain, JSON, JS, TS, Python, SQL, YAML, Markdown, HTML, CSS, Shell). Open any file directly from the File Explorer, save back to disk (`⌘S` / Save As), send selected lines straight to the active terminal, or hand off JSON to the JSON Analyzer.

### 4. Lossless Recursive Split-Pane Engine
- Split horizontally (`⌘⇧D`) or vertically (`⌘D`) to arbitrary depth and drag dividers smoothly.
- Layout computation is decoupled from a flat terminal mounting layer — **splitting or closing any pane never unmounts existing terminals**, preserving 100% of scrollback history and running processes.

### 5. 11 Curated Themes + Visual Theme Studio
- Ships with 11 classic dark & light themes: **Midnight Aurora**, **Solarized Dark**, **Solarized Light**, **Dracula**, **One Dark Pro**, **Gruvbox Dark**, **Obsidian Emerald**, **Tokyo Night**, **Catppuccin Mocha**, **Nord Frost**, and **Daylight Paper**.
- Built-in **Theme Studio** (`⌘,`) to fork any preset, tweak core + 16 ANSI colors with live terminal preview, and **import/export JSON themes** (compatible with NexoTerm, Windows Terminal, and xterm JSON formats).
- Classic **Block cursor** by default (hollow outline when unfocused), switchable live to Bar or Underline via Settings or Command Palette.

### 6. Native macOS Polish & Cross-Platform Architecture
- Seamless macOS `Overlay` titlebar with aligned traffic lights, full blank-area window dragging, and double-click maximize/restore.
- Minimalist icon-only toolbar keeps visual noise near zero.
- Backend `ActiveSession` Rust Trait makes extending to **SSH, SFTP, Docker exec, Serial, or AI workflows** clean and modular.

---

## Screenshots

### Built-in File Explorer & Two-Way Directory Sync (`⌘E`)
<p align="center">
  <img src="./docs/screenshots/file-explorer.png" alt="NexoTerm Built-in File Explorer" width="92%" />
</p>

### Built-in Developer Toolbox (`⌘J` · Solarized Dark)
<p align="center">
  <img src="./docs/screenshots/tools-drawer.png" alt="NexoTerm Built-in Developer Toolbox" width="92%" />
</p>

### Multi-Tab & Lossless Split-Pane Workspace
<p align="center">
  <img src="./docs/screenshots/workspace-split.png" alt="NexoTerm Split-Pane Workspace" width="92%" />
</p>

### Theme Presets & Appearance Preferences
<p align="center">
  <img src="./docs/screenshots/settings-themes.png" alt="NexoTerm Theme Studio & Preferences" width="92%" />
</p>

---

## Keyboard Shortcuts

| Action | macOS | Windows / Linux |
| :--- | :--- | :--- |
| New Terminal Tab | `⌘ T` | `Ctrl + Shift + T` |
| Close Active Pane / Tab | `⌘ W` | `Ctrl + Shift + W` |
| Split Vertically (Right) | `⌘ D` | `Ctrl + Shift + D` |
| Split Horizontally (Down) | `⌘ ⇧ D` | `Ctrl + Alt + D` |
| Focus Previous / Next Pane | `⌘ [` / `⌘ ]` | `Ctrl + Shift + [` / `]` |
| Switch Tab 1–9 | `⌘ 1` – `⌘ 9` | Click Tab |
| Toggle File Explorer | `⌘ E` | `Ctrl + E` |
| Toggle Bottom Multi-Tab Editor | `⌘ ⇧ E` | `Ctrl + Shift + E` |
| Reopen Recently Closed Draft | `⌘ ⇧ T` | `Ctrl + Shift + T` (in editor) |
| Toggle Developer Toolbox | `⌘ J` | `Ctrl + J` |
| Open Command Palette | `⌘ K` | `Ctrl + K` |
| Search in Terminal | `⌘ F` | `Ctrl + Shift + F` |
| Zoom In / Out / Reset Font | `⌘ +` / `⌘ -` / `⌘ 0` | `Ctrl + Shift + +` / `-` / `0` |
| Open Preferences | `⌘ ,` | `Ctrl + ,` |

---

## Architecture

```text
nexoterm/
├── src/                      # React 19 + TypeScript + Tailwind v4 Frontend
│   ├── components/           # TitleBar / FileExplorer / BottomEditor (CodeMirror 6) / SplitPaneContainer / TerminalPane / CommandPalette / SettingsModal
│   │   └── tools/            # ToolsDrawer + ToolRegistry + 20 built-in tools (Network / Encoding / Dev / Finance / Life)
│   ├── core/                 # Tauri IPC bridge (sessionBridge)
│   ├── data/                 # Structured offline datasets (visa directory, etc.)
│   ├── store/                # Zustand workspace store, Hot-Exit editor session & split-tree layout
│   ├── themes/               # 11 built-in themes + Theme Studio derivation & JSON parser
│   └── types/                # Strict TypeScript contracts
├── src-tauri/                # Rust (Tauri v2) Native Backend
│   ├── src/session/          # ActiveSession trait + cross-platform LocalPtySession (portable-pty + live CWD)
│   ├── src/editor.rs         # Atomic Hot-Exit scratchpad persistence & safe local file read/write
│   ├── src/fs_manager.rs     # Native local filesystem explorer, safe OS trash & file preview
│   ├── src/tools.rs          # Native async services (Ports/Kill, DoH+TLS Cert, WHOIS, IP Purity, BIN, FX Rates)
│   ├── src/settings.rs       # Cross-platform JSON settings, pinned tools/dirs, custom themes & world clocks
│   └── src/commands.rs       # Tauri invoke command surface
└── assets/                   # macOS Squircle app icon sources
```

---

## Development & Build

### Prerequisites
- [Node.js](https://nodejs.org/) >= 20
- [Rust & Cargo](https://rustup.rs/) >= 1.80
- **macOS**: Xcode Command Line Tools (`xcode-select --install`)
- **Windows**: MSVC Build Tools & WebView2 (pre-installed on Windows 11)

### Run Locally
```bash
npm install
npm run tauri:dev
```

### Build Production Installer
```bash
# macOS -> .app & .dmg | Windows -> .msi & .exe
npm run tauri:build
```

---

## Roadmap

- [x] Cross-platform local PTY engine (`portable-pty` + Tauri v2 binary `Channel`)
- [x] Lossless recursive split panes, multi-tabs & native macOS titlebar
- [x] 11 classic themes + Visual Theme Studio (JSON import/export) + Block cursor
- [x] Built-in 20-in-1 Toolbox (`⌘J`) with `⊞ All (20)` Launcher, ★ Pinned Bar & `ToolRegistry`: Ports, DNS/SSL, IP Purity, WHOIS, CIDR, JSON, JWT, URL, Base64, Diff, Cron, Crypto/UUID, Regex, Timestamp, Tax, Loan/Compound, Currency FX, BIN, 5-City World Clock & China Visa-Free Directory
- [x] Built-in File Explorer (`⌘E`): two-way terminal CWD sync, bookmarks, preview & OS trash
- [x] Built-in Bottom Multi-Tab Text Editor (`⌘⇧E`): CodeMirror 6 (11 languages, `⌘D` multi-cursor, `⌘F` find/replace), Rust atomic Hot-Exit crash recovery & persistent Recently Closed trash (`⌘⇧T`)
- [ ] SSH profile manager (keys, `~/.ssh/config`, JumpHost) & SFTP remote file browser
- [ ] Command snippets & plugin extension API
- [ ] Built-in AI terminal assistant (command generation & error diagnostics)
- [ ] Automated GitHub Actions cross-platform releases (macOS Universal + Windows)

## License

MIT © NexoTerm Contributors
