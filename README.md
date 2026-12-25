<p align="center">
  <img src="./public/logo.png" width="110" height="110" alt="NexoTerm Logo" />
</p>

<h1 align="center">NexoTerm</h1>

<p align="center">
  轻量、现代、高度可扩展的跨平台终端工具（macOS 优先，兼顾 Windows / Linux）
</p>

<p align="center">
  基于 <strong>Tauri v2 (Rust)</strong> + <strong>React 19</strong> + <strong>TypeScript</strong> + <strong>xterm.js</strong> 构建
</p>

---

## 界面预览

### 多标签与自由递归分屏工作台
<p align="center">
  <img src="./docs/screenshots/workspace-split.png" alt="NexoTerm 多标签与分屏工作台" width="92%" />
</p>

### 偏好设置与可视化主题配色
<p align="center">
  <img src="./docs/screenshots/settings-themes.png" alt="NexoTerm 偏好设置与多主题切换" width="92%" />
</p>

## 为什么选择 NexoTerm？（资源消耗对比）

与常见基于 Electron（内置完整 Chromium + Node.js 运行时）的现代终端相比，NexoTerm 采用 **Tauri v2 (Rust 原生后端) + 系统原生 WebView + `portable-pty`** 架构，在保持现代高颜值 UI 与高扩展性的同时，大幅压低了系统开销：

| 对比维度 | **NexoTerm (Tauri v2 + Rust)** | 常见 Electron 现代终端（如 Tabby / Hyper） |
| :--- | :--- | :--- |
| **安装包体积 (macOS DMG)** | **~4.3 MiB**（`.app` 约 **4.8 MiB**） | ~130 – 200+ MiB |
| **常驻内存占用 (空闲)** | **~40 – 80 MiB** | ~200 – 450+ MiB |
| **冷启动速度** | **毫秒级瞬开** | ~1.5 – 4 秒 |
| **PTY 底层引擎** | Rust 原生 `portable-pty` + 二进制流 Channel | Node.js `node-pty` (C++ 原生扩展) |
| **渲染性能** | `xterm.js` 6.0 WebGL GPU 加速（异常自动降级） | `xterm.js` + Chromium 进程 |

> 既有接近原生终端的轻快体感与低内存占用，又拥有现代 React + TypeScript 前端的无限界面定制能力，适合长期常驻后台或同时开启多个分屏工作区。

## 核心特性 (v0.1.1)

- **轻量高性能**：基于 Tauri v2 + Rust `portable-pty`，通过二进制流 `Channel` 直通前端 `xterm.js` 并支持 WebGL GPU 加速渲染。
- **沉浸式现代界面**：macOS 原生融合标题栏（精准居中 `Overlay` 交通灯、标题栏任意空白区原生拖拽与双击缩放）。
- **丰富的主题与定制工坊**：内置 **11 套经典配色**（Midnight Aurora、Solarized Dark / Light、Dracula、One Dark Pro、Gruvbox Dark、Obsidian Emerald、Tokyo Night、Catppuccin Mocha、Nord Frost、Daylight Paper），并支持可视化**定制主题工坊**（核心色 + 16 色 ANSI 实时预览、JSON 一键导入导出）。
- **无损多标签与自由递归分屏**：采用布局计算与终端实例解耦的扁平化渲染引擎，任意层级水平/垂直分屏、拖拽调节比例或关闭分屏时，**已有终端会话与历史输出 100% 保留不中断**。
- **高效交互体验**：
  - 默认经典**方块光标 (`Block`)**，支持失焦镂空方块与实时切换竖线/下划线
  - 内置命令面板（`⌘K` / `Ctrl+K`），支持关键词模糊检索命令、主题与光标样式
  - 终端输出页内搜索（`⌘F` / `Ctrl+Shift+F`），支持大小写敏感与上下文跳转
  - 主题、字体、字号、行高、光标样式热更新与本地持久化配置
- **可扩展架构**：Rust 后端抽象 `ActiveSession` Trait，前端预留命令注册与设置持久化机制，便于后续平滑扩展 SSH、SFTP、Docker、串口与 AI 助手功能。

## 技术架构

```text
nexoterm/
├── src/                      # React + TypeScript + Tailwind v4 前端
│   ├── components/           # TitleBar / SplitPaneContainer / TerminalPane / CommandPalette / SettingsModal / StatusBar
│   ├── core/                 # Tauri IPC 会话通信桥 (sessionBridge)
│   ├── store/                # Zustand 工作区状态与递归分屏树管理
│   ├── themes/               # 6 套内置 UI + ANSI 16 色主题
│   └── types/                # 完整 TypeScript 类型定义
├── src-tauri/                # Rust (Tauri v2) 原生后端
│   ├── src/session/          # ActiveSession 统一抽象 + LocalPtySession (portable-pty)
│   ├── src/settings.rs       # 跨平台本地 JSON 配置持久化
│   └── src/commands.rs       # Tauri Command 接口层
└── assets/                   # 应用主图标与备选设计源文件
```

## 快捷键一览

| 操作 | macOS | Windows / Linux |
| :--- | :--- | :--- |
| 新建终端标签 | `⌘ T` | `Ctrl + Shift + T` |
| 关闭当前分屏 / 标签 | `⌘ W` | `Ctrl + Shift + W` |
| 向右垂直分屏 | `⌘ D` | `Ctrl + Shift + D` |
| 向下水平分屏 | `⌘ ⇧ D` | `Ctrl + Alt + D` |
| 切换相邻分屏 | `⌘ [` / `⌘ ]` | `Ctrl + Shift + [` / `]` |
| 快速切换标签页 | `⌘ 1` ~ `⌘ 9` | 点击标签 |
| 打开命令面板 | `⌘ K` | `Ctrl + K` |
| 终端输出搜索 | `⌘ F` | `Ctrl + Shift + F` |
| 放大 / 缩小 / 重置字号 | `⌘ +` / `⌘ -` / `⌘ 0` | `Ctrl + Shift + +` / `-` / `0` |
| 打开偏好设置 | `⌘ ,` | `Ctrl + ,` |

## 本地开发与构建

### 前置依赖

- [Node.js](https://nodejs.org/) >= 20
- [Rust & Cargo](https://rustup.rs/) >= 1.80
- macOS：Xcode Command Line Tools（`xcode-select --install`）
- Windows：MSVC Build Tools 与 WebView2（Windows 11 默认自带）

### 运行开发环境

```bash
# 安装前端依赖
npm install

# 启动 Tauri 桌面端热重载开发模式
npm run tauri:dev
```

### 打包正式桌面安装包

```bash
# 构建当前平台安装包（macOS 生成 .app / .dmg，Windows 生成 .msi / .exe）
npm run tauri:build
```

## 后续规划 (Roadmap)

- [ ] SSH 主机管理器（支持密码 / 密钥 / `~/.ssh/config` 导入 / 跳板机）
- [ ] SFTP 可视化文件侧边栏（拖拽上传与下载）
- [ ] 插件化扩展系统与快捷命令片段库
- [ ] AI 终端助手（自然语言转命令、报错智能解释）
- [ ] Windows 原生标题栏与 ConPTY 深度体验打磨

## License

MIT
