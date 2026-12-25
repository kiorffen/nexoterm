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
  <img src="https://img.shields.io/badge/macOS%20DMG-2.19%20MiB-34d399?style=flat-square" alt="Bundle Size" />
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
| **macOS DMG Installer** | **~2.2 MiB** (`.app` ~4.0 MiB) | ~130 – 200+ MiB |
| **Idle Memory (RAM)** | **~40 – 80 MiB** | ~200 – 450+ MiB |
| **Cold Startup** | **Sub-second (instant)** | ~1.5 – 4 s |
| **PTY Engine** | Native Rust `portable-pty` + binary IPC `Channel` | Node.js `node-pty` (C++ native addon) |
| **Rendering** | `xterm.js` 6.0 WebGL GPU acceleration (auto fallback) | `xterm.js` inside bundled Chromium |

---

## Key Highlights

### 1. Built-in File Explorer with Two-Way Terminal Sync (`⌘E` / `Ctrl+E`)
Toggle a sleek resizable left sidebar that coexists cleanly alongside the terminal and right-hand Toolbox (creating a true 3-pane workspace):
- **Two-Way Directory Sync**: Jump the active terminal directly into any browsed folder (`cd`), open a new tab at that directory, or pull the active shell's live working directory back into the explorer (`⌖`) without touching your `.zshrc`.
- **Rapid Directory Navigation**: Editable breadcrumb address bar (supports `~/` expansion), Back/Forward history, **Pinned Directory Bookmarks (★)** synced with `⌘K` Command Palette for instant terminal `cd`, plus quick filter, sorting, and `.*` dotfiles toggle.
- **Instant Preview & Toolbox Handoff**: Preview code, configs, logs, and images (PNG/JPG/WebP/SVG) inline; send any `.json` file straight into the right-hand **JSON Serialization Analyzer** in one click, or insert safely-quoted paths (`↵`) into your shell cursor.
- **Safe File Operations**: Create folders, rename inline, reveal in Finder/Explorer, open with default app, and safely move items to the OS Trash with confirmation.

### 2. Built-in Developer Toolbox (`⌘J` / `Ctrl+J`)
Slide open a resizable side drawer right next to your active terminal — copy logs, IPs, or escaped JSON from your shell and inspect them without losing terminal context (plus one-click wide-screen mode `⤢`):
- **BIN Prefix Lookup**: Identify card scheme (Visa, Mastercard, UnionPay, Amex, JCB, etc.), issuer bank, card type, and country from public 6–8 digit BIN prefixes via a built-in offline database + Rust HTTP fallback (`binlist.net`). Never stores full card numbers.
- **IP Purity & Multi-Exit Diagnostics**: Inspired by `ip.coffee`, probes multiple exit routes in parallel, checks any IPv4/IPv6 address, and presents a **0–100 Purity Ring Score**, residential vs. IDC/datacenter classification, ASN/ISP/geo breakdown, and a 6-point risk matrix (IDC, Proxy, VPN, Tor, Abuse, Mobile).
- **JSON Serialization Analyzer**: Zero-latency local JSON workbench featuring **auto-unescape for double-serialized log strings (`\"...\"`)**, pretty-print (2/4 spaces), minify, escape, key sorting, syntax error diagnostics, and an **interactive collapsible Tree View with one-click JSONPath copy** (`$.node.asn`).

### 3. Lossless Recursive Split-Pane Engine
- Split horizontally (`⌘⇧D`) or vertically (`⌘D`) to arbitrary depth and drag dividers smoothly.
- Layout computation is decoupled from a flat terminal mounting layer — **splitting or closing any pane never unmounts existing terminals**, preserving 100% of scrollback history and running processes.

### 4. 11 Curated Themes + Visual Theme Studio
- Ships with 11 classic dark & light themes: **Midnight Aurora**, **Solarized Dark**, **Solarized Light**, **Dracula**, **One Dark Pro**, **Gruvbox Dark**, **Obsidian Emerald**, **Tokyo Night**, **Catppuccin Mocha**, **Nord Frost**, and **Daylight Paper**.
- Built-in **Theme Studio** (`⌘,`) to fork any preset, tweak core + 16 ANSI colors with live terminal preview, and **import/export JSON themes** (compatible with NexoTerm, Windows Terminal, and xterm JSON formats).
- Classic **Block cursor** by default (hollow outline when unfocused), switchable live to Bar or Underline via Settings or Command Palette.

### 5. Native macOS Polish & Cross-Platform Architecture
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
│   ├── components/           # TitleBar / FileExplorer / SplitPaneContainer / TerminalPane / CommandPalette / SettingsModal
│   │   └── tools/            # Resizable ToolsDrawer + BinTool / IpPurityTool / JsonTool
│   ├── core/                 # Tauri IPC bridge (sessionBridge)
│   ├── store/                # Zustand workspace store & split-tree layout state
│   ├── themes/               # 11 built-in themes + Theme Studio derivation & JSON parser
│   └── types/                # Strict TypeScript contracts
├── src-tauri/                # Rust (Tauri v2) Native Backend
│   ├── src/session/          # ActiveSession trait + cross-platform LocalPtySession (portable-pty + live CWD)
│   ├── src/fs_manager.rs     # Native local filesystem explorer, safe OS trash & file preview
│   ├── src/tools.rs          # Native async HTTP services for BIN lookup & IP purity diagnostics
│   ├── src/settings.rs       # Cross-platform JSON settings & custom themes persistence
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
- [x] Built-in Developer Toolbox (`⌘J`): BIN Lookup, IP Purity Diagnostics, JSON Analyzer
- [x] Built-in File Explorer (`⌘E`): two-way terminal CWD sync, bookmarks, preview & OS trash
- [ ] SSH profile manager (keys, `~/.ssh/config`, JumpHost) & SFTP remote file browser
- [ ] Command snippets & plugin extension API
- [ ] Built-in AI terminal assistant (command generation & error diagnostics)
- [ ] Automated GitHub Actions cross-platform releases (macOS Universal + Windows)

## License

MIT © NexoTerm Contributors
