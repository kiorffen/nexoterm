<p align="center">
  <img src="./public/logo.png" width="110" height="110" alt="NexoTerm Logo" />
</p>

<h1 align="center">NexoTerm</h1>

<p align="center">
  <strong>轻量、现代、内置开发者工具箱的可扩展跨平台终端</strong>
</p>

<p align="center">
  基于 <strong>Tauri v2 (Rust)</strong> · <strong>React 19</strong> · <strong>TypeScript</strong> · <strong>xterm.js</strong> 构建
</p>

<p align="center">
  <a href="./README.md">English</a> | <strong>简体中文</strong>
</p>

<p align="center">
  <a href="https://github.com/kiorffen/nexoterm/releases"><img src="https://img.shields.io/github/v/release/kiorffen/nexoterm?style=flat-square&color=38bdf8" alt="Release" /></a>
  <img src="https://img.shields.io/badge/macOS%20DMG-2.24%20MiB-34d399?style=flat-square" alt="Bundle Size" />
  <img src="https://img.shields.io/badge/%E5%86%85%E7%BD%AE%E5%B7%A5%E5%85%B7-11%20%E6%AC%BE-fbbf24?style=flat-square" alt="11 Built-in Tools" />
  <img src="https://img.shields.io/badge/Tauri%20v2-Rust-f97316?style=flat-square" alt="Tauri v2" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-a78bfa?style=flat-square" alt="MIT License" /></a>
</p>

---

## 为什么选择 NexoTerm？（资源消耗对比）

常见基于 Electron（内置完整 Chromium + Node.js 运行时）的现代终端虽然漂亮，但安装包动辄 **150–200+ MB**、空闲内存占用 **200–450+ MB**；而传统极简终端又缺少现代图形化交互与常用开发辅助能力。

**NexoTerm 兼顾两者的优势**：底层采用 **Tauri v2 (Rust 原生后端) + 系统原生 WebView + `portable-pty`**，在保持毫秒级启动与极低内存占用的同时，内置可拉伸的 **开发者瑞士军刀抽屉**，让你在终端里一站式完成日常高频排查。

| 对比维度 | **NexoTerm (Tauri v2 + Rust)** | 常见 Electron 现代终端（如 Tabby / Hyper） |
| :--- | :--- | :--- |
| **安装包体积 (macOS DMG)** | **~2.24 MiB**（`.app` 约 **4.1 MiB**） | ~130 – 200+ MiB |
| **常驻内存占用 (空闲)** | **~40 – 80 MiB** | ~200 – 450+ MiB |
| **冷启动速度** | **毫秒级瞬开** | ~1.5 – 4 秒 |
| **PTY 底层引擎** | Rust 原生 `portable-pty` + 二进制流 `Channel` | Node.js `node-pty` (C++ 原生扩展) |
| **渲染性能** | `xterm.js` 6.0 WebGL GPU 加速（异常自动降级） | `xterm.js` + 内置 Chromium 进程 |

---

## 核心亮点

### 1. 内置文件管理器与终端双向路径联动（`⌘E` / `Ctrl+E`）
点击顶栏独立文件夹图标或按 `⌘E`，在左侧展开可拖拽调宽的文件浏览器，可与右侧 Tools 抽屉同时并存构成高效三栏工作台：
- **终端 ↔ 文件栏双向同步**：一键 `cd` 让当前终端切入浏览目录、右键在指定目录新建终端标签，或点击 `⌖` 实时读取当前终端进程的工作目录同步回文件栏（无需修改 `.zshrc`）。
- **极速目录定位**：可点击/双击直接输入跳转的面包屑地址栏（支持 `~/` 展开）、前进/后退历史、**★ 常用目录收藏夹**（自动同步进 `⌘K` 命令面板，随时关键词回车秒切）、当前目录实时过滤、排序与 `.*` 隐藏文件开关。
- **内置极速预览 + 打通 JSON 工具箱**：点击文本/代码/日志/图片（PNG/JPG/WebP/SVG）直接在底部预览；预览 `.json` 文件时支持**一键送入右侧 JSON 序列化分析器**；悬停任意条目点 `↵` 直接向终端光标插入带安全引号的完整路径。
- **安全实用文件操作**：行内新建文件夹、重命名、在 Finder 中显示、默认应用打开，以及接入系统原生废纸篓的安全删除（带二次确认）。

### 2. 内置 11 合 1 开发者与效率工具箱 + 启动器（`⌘J` / `Ctrl+J`）
点击顶栏极简扳手图标或按 `⌘J`，从右侧平滑展开可拖拽拉宽的辅助抽屉（支持一键宽屏 `⤢`），**完全不遮挡左侧终端**。底层由统一 **`ToolRegistry`** 驱动，升级为 **`⊞ 全部 (11)` 启动器**（支持关键词模糊搜索、分类胶囊筛选与 2 列哑光宫格）+ **顶栏 `★` 自定义置顶**（最多置顶 5 个最高频工具，持久化保存并自动同步至 `⌘K` 命令面板）：
- **网络排查**
  - **IP 纯净度分析（类 `ip.coffee`）**：本机多路出口并行探测 + 任意 IPv4/IPv6 深度体检，展示 **0–100 纯净度环形评分**、家宽 / IDC 识别、ASN/ISP/归属地与 6 项风控矩阵。
  - **域名 WHOIS 查询**：Rust 后端 **RDAP HTTPS 优先 + 43 端口原生 TCP WHOIS 兜底**双轨查询（支持 `.com` / `.cn` / `.io` / `.ai` 等），粘贴完整 URL 自动剥离根域名，展示注册商、到期剩余天数预警、DNSSEC、NS 记录与可折叠原始报文。
- **编解码与序列化**
  - **JSON 序列化分析**：自动识别并一键「反转义 + 美化」日志里的二次转义 JSON，支持格式化（2/4 空格）、压缩、转义、键名排序，以及**可折叠交互式结构树（一键复制 JSONPath）**。
  - **URL 编解码**：支持 `encodeURIComponent` / `encodeURI` 双模式实时编解码、一键互换，并自动拆解 **Query 参数键值表**。
  - **Base64 编解码**：原生完整 UTF-8 中文无乱码、支持 **URL-Safe** 开关与双向互换，识别 `data:image/...` 自动渲染图片内联预览。
- **开发常用**
  - **Unix 时间戳转换**：顶部实时跳动时钟（暂停/复制）、自动识别 10/13/16 位精度、多时区对照、相对时间及日期文本反向转换。
- **金融与财务**
  - **个人所得税计算器**：中国现行综合所得累计预扣法纯本地计算，支持五险一金比例/自定义、专项附加扣除快捷勾选、**1~12 月逐月实发明细（高亮跳档月）**以及**年终奖单独计税 vs 并入综合所得省税对比**。
  - **主要货币汇率**：Rust 双源拉取国际市场中间价（`open.er-api.com` + 欧洲央行 `frankfurter.app`，30 分钟缓存 + 离线兜底），支持 **CNY / USD / HKD / EUR / GBP / JPY / SGD / AUD / CAD / KRW / CHF / THB** 12 种货币实时联动换算。
  - **BIN 卡号段查询**：仅识别前 6–8 位公开前缀，离线高频库 + `binlist.net` 兜底秒查卡组织与发卡行。
- **生活 / 出行**
  - **世界时钟（自定义 5 城）**：默认 **上海、新加坡、洛杉矶、华盛顿（美东 DC）、伦敦** 5 城实时卡片，自动识别欧美夏令时（`DST`）、昼夜/工作时段与相对北京时差；支持从 50+ 全球城市中自由替换并持久化，附带 **跨时区对照滑块（-12h ~ +12h）**。
  - **中国签证免签国家列表**：双视角速查——**中国护照出境（62 项）**覆盖互免/单方面免签/落地签/电子签（含大洲与热门地搜索），以及**外籍来华免签**（30 天单方面免签 50 国 + 240 小时过境免签 57 国），底部附核对日期与领事服务网/移民局核验入口。

### 3. 无损递归分屏引擎
- 支持任意层级水平（`⌘⇧D`）与垂直（`⌘D`）分屏及拖拽平滑调节比例。
- 采用布局计算与扁平渲染解耦架构：**新增分屏或关闭分屏绝不会卸载重建已有终端**，历史输出与正在运行的进程 100% 保留不中断。

### 4. 11 套经典配色 + 可视化主题工坊
- 内置 11 套精选暗夜与浅色主题：**Midnight Aurora**、**Solarized Dark**、**Solarized Light**、**Dracula**、**One Dark Pro**、**Gruvbox Dark**、**Obsidian Emerald**、**Tokyo Night**、**Catppuccin Mocha**、**Nord Frost**、**Daylight Paper**。
- 内置 **定制主题工坊**（`⌘,`）：可复制任意预设二次微调、实时预览终端、自定义核心色（外壳自动联动）与完整 16 色 ANSI 调色板，支持 **JSON 一键导入导出**（兼容 NexoTerm / Windows Terminal / xterm 配色格式）。
- 默认采用经典 **方块光标 (`Block`)**（失焦显示镂空方块），可在设置或 `⌘K` 命令面板实时切换竖线/下划线。

### 5. macOS 原生质感与可扩展架构
- 极简纯图标顶栏、原生精准居中的 `Overlay` 交通灯、标题栏任意空白区拖拽与双击最大化/还原。
- Rust 后端抽象统一 `ActiveSession` Trait，方便后续平滑扩展 **SSH、SFTP、Docker、串口与 AI 助手**。

---

## 界面预览

### 内置文件管理器与终端双向路径联动（`⌘E`）
<p align="center">
  <img src="./docs/screenshots/file-explorer.png" alt="NexoTerm 内置文件管理器" width="92%" />
</p>

### 内置开发者工具箱（`⌘J` · Solarized Dark）
<p align="center">
  <img src="./docs/screenshots/tools-drawer.png" alt="NexoTerm 内置开发者工具箱" width="92%" />
</p>

### 多标签与自由递归分屏工作台
<p align="center">
  <img src="./docs/screenshots/workspace-split.png" alt="NexoTerm 多标签与分屏工作台" width="92%" />
</p>

### 偏好设置与可视化主题配色
<p align="center">
  <img src="./docs/screenshots/settings-themes.png" alt="NexoTerm 偏好设置与多主题切换" width="92%" />
</p>

---

## 快捷键一览

| 操作 | macOS | Windows / Linux |
| :--- | :--- | :--- |
| 新建终端标签 | `⌘ T` | `Ctrl + Shift + T` |
| 关闭当前分屏 / 标签 | `⌘ W` | `Ctrl + Shift + W` |
| 向右垂直分屏 | `⌘ D` | `Ctrl + Shift + D` |
| 向下水平分屏 | `⌘ ⇧ D` | `Ctrl + Alt + D` |
| 切换相邻分屏 | `⌘ [` / `⌘ ]` | `Ctrl + Shift + [` / `]` |
| 快速切换标签页 | `⌘ 1` ~ `⌘ 9` | 点击标签 |
| 打开 / 关闭文件管理器 | `⌘ E` | `Ctrl + E` |
| 打开 / 关闭开发者工具箱 | `⌘ J` | `Ctrl + J` |
| 打开命令面板 | `⌘ K` | `Ctrl + K` |
| 终端输出搜索 | `⌘ F` | `Ctrl + Shift + F` |
| 放大 / 缩小 / 重置字号 | `⌘ +` / `⌘ -` / `⌘ 0` | `Ctrl + Shift + +` / `-` / `0` |
| 打开偏好设置 | `⌘ ,` | `Ctrl + ,` |

---

## 技术架构

```text
nexoterm/
├── src/                      # React 19 + TypeScript + Tailwind v4 前端
│   ├── components/           # TitleBar / FileExplorer / SplitPaneContainer / TerminalPane / CommandPalette / SettingsModal
│   │   └── tools/            # ToolsDrawer + ToolRegistry 启动器 + 11 款内置工具（JSON/IP/WHOIS/BIN/时间戳/URL/Base64/个税/汇率/时钟/免签）
│   ├── core/                 # Tauri IPC 会话与工具通信桥 (sessionBridge)
│   ├── data/                 # 内置结构化离线参考数据（中国出入境免签列表等）
│   ├── store/                # Zustand 工作区状态与递归分屏树管理
│   ├── themes/               # 11 套内置主题 + 主题工坊颜色派生与 JSON 导入解析
│   └── types/                # 完整 TypeScript 类型定义
├── src-tauri/                # Rust (Tauri v2) 原生后端
│   ├── src/session/          # ActiveSession 统一抽象 + 跨平台 LocalPtySession (portable-pty + 实时 CWD)
│   ├── src/fs_manager.rs     # 原生本地文件浏览、文本/图片预览与系统废纸篓安全删除
│   ├── src/tools.rs          # 原生异步工具服务（BIN / IP 纯净度 / RDAP+TCP43 WHOIS / 双源实时汇率）
│   ├── src/settings.rs       # 跨平台 JSON 配置持久化（主题 / 置顶工具与目录 / 世界时钟 5 城）
│   └── src/commands.rs       # Tauri Command 接口层
└── assets/                   # macOS Squircle 主图标与备选设计源文件
```

---

## 本地开发与构建

### 前置依赖
- [Node.js](https://nodejs.org/) >= 20
- [Rust & Cargo](https://rustup.rs/) >= 1.80
- **macOS**：Xcode Command Line Tools（`xcode-select --install`）
- **Windows**：MSVC Build Tools 与 WebView2（Windows 11 默认自带）

### 运行开发环境
```bash
npm install
npm run tauri:dev
```

### 打包正式安装包
```bash
# macOS 生成 .app / .dmg，Windows 生成 .msi / .exe
npm run tauri:build
```

---

## 路线图 (Roadmap)

- [x] 跨平台本地 PTY 引擎（`portable-pty` + Tauri v2 二进制流 `Channel`）
- [x] 无损递归分屏、多标签与 macOS 原生融合标题栏
- [x] 11 套经典主题 + 可视化定制主题工坊（JSON 导入导出）+ 方块光标
- [x] 内置 11 合 1 工具箱（`⌘J`）与 `⊞ 全部` 启动器 / `★` 自由置顶：JSON、IP 纯净度、WHOIS、BIN、时间戳、URL、Base64、个税计算器、主要货币汇率、5 城世界时钟、中国签证免签列表
- [x] 内置文件管理器（`⌘E`）：终端双向路径同步、收藏目录 `⌘K` 秒切、文本/图片预览与废纸篓安全删除
- [ ] SSH 主机管理器（密钥 / `~/.ssh/config` 导入 / 跳板机）与 SFTP 远程文件浏览
- [ ] 快捷命令片段库与插件扩展 API
- [ ] AI 终端助手（自然语言转命令、报错智能解释）
- [ ] GitHub Actions 自动构建 macOS + Windows 双平台 Release

## License

MIT © NexoTerm Contributors
