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
  <img src="https://img.shields.io/badge/macOS%20DMG-2.53%20MiB-34d399?style=flat-square" alt="Bundle Size" />
  <img src="https://img.shields.io/badge/%E5%86%85%E7%BD%AE%E5%B7%A5%E5%85%B7-20%20%E6%AC%BE-fbbf24?style=flat-square" alt="20 Built-in Tools" />
  <img src="https://img.shields.io/badge/%E5%BA%95%E9%83%A8%E7%BC%96%E8%BE%91%E5%99%A8-Hot%20Exit-c084fc?style=flat-square" alt="Hot-Exit Editor" />
  <img src="https://img.shields.io/badge/Tauri%20v2-Rust-f97316?style=flat-square" alt="Tauri v2" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-a78bfa?style=flat-square" alt="MIT License" /></a>
</p>

---

## 为什么选择 NexoTerm？（资源消耗对比）

常见基于 Electron（内置完整 Chromium + Node.js 运行时）的现代终端虽然漂亮，但安装包动辄 **150–200+ MB**、空闲内存占用 **200–450+ MB**；而传统极简终端又缺少现代图形化交互与常用开发辅助能力。

**NexoTerm 兼顾两者的优势**：底层采用 **Tauri v2 (Rust 原生后端) + 系统原生 WebView + `portable-pty`**，在保持毫秒级启动与极低内存占用的同时，内置可拉伸的 **开发者瑞士军刀抽屉**，让你在终端里一站式完成日常高频排查。

| 对比维度 | **NexoTerm (Tauri v2 + Rust)** | 常见 Electron 现代终端（如 Tabby / Hyper） |
| :--- | :--- | :--- |
| **安装包体积 (macOS DMG)** | **~2.53 MiB**（`.app` 约 **4.5 MiB**） | ~130 – 200+ MiB |
| **常驻内存占用 (空闲)** | **~40 – 80 MiB** | ~200 – 450+ MiB |
| **冷启动速度** | **毫秒级瞬开** | ~1.5 – 4 秒 |
| **PTY 底层引擎** | Rust 原生 `portable-pty` + 二进制流 `Channel` | Node.js `node-pty` (C++ 原生扩展) |
| **渲染性能** | `xterm.js` 6.0 WebGL GPU 加速（异常自动降级） | `xterm.js` + 内置 Chromium 进程 |

---

## 快速安装（macOS Apple Silicon）

### 方式一：一行命令自动安装 / 升级（推荐，彻底免“已损坏”弹窗）
自动下载最新 Release DMG、安装至 `/Applications` 并自动移除 macOS 浏览器下载隔离标记：

```bash
curl -fsSL https://raw.githubusercontent.com/kiorffen/nexoterm/main/install.sh | bash
```

### 方式二：手动下载 DMG 安装包
1. 前往 [GitHub Releases](https://github.com/kiorffen/nexoterm/releases/latest) 下载最新的 `NexoTerm_*_aarch64.dmg`，将 **NexoTerm** 拖入右侧 **Applications（应用程序）** 文件夹。
2. **如首次打开提示「“NexoTerm”已损坏，无法打开」**：并非安装包损坏，而是开源免费软件未购买苹果付费公证证书触发了 macOS 浏览器下载隔离机制（Gatekeeper）。打开系统终端执行一次以下命令即可永久解决：
   ```bash
   xattr -cr /Applications/NexoTerm.app
   ```

---

## 核心亮点

### 1. 内置文件管理器与终端双向路径联动（`⌘E` / `Ctrl+E`）
点击顶栏独立文件夹图标或按 `⌘E`，在左侧展开可拖拽调宽的文件浏览器，可与右侧 Tools 抽屉同时并存构成高效三栏工作台：
- **终端 ↔ 文件栏双向同步**：一键 `cd` 让当前终端切入浏览目录、右键在指定目录新建终端标签，或点击 `⌖` 实时读取当前终端进程的工作目录同步回文件栏（无需修改 `.zshrc`）。
- **极速目录定位**：可点击/双击直接输入跳转的面包屑地址栏（支持 `~/` 展开）、前进/后退历史、分组清晰的 **★ 书签与系统位置** 哑光弹层（自动同步进 `⌘K` 命令面板秒切）、当前目录实时过滤、`.*` 隐藏文件开关，以及 **文件创建/修改时间展示**（支持右列一键切换「大小 / 修改 / 创建」并与排序智能联动，底部固定状态栏悬停即时显示双时间，预览区精确到秒）。
- **内置极速预览 + 打通 JSON 工具箱**：点击文本/代码/日志/图片（PNG/JPG/WebP/SVG）直接在底部预览；预览 `.json` 文件时支持**一键送入右侧 JSON 序列化分析器**；悬停任意条目点 `↵` 直接向终端光标插入带安全引号的完整路径。
- **安全实用文件操作**：支持真实文件/文件夹的 **复制、剪切与粘贴（`⌘C` / `⌘X` / `⌘V`）**，并与系统原生文件剪贴板双向互通（可直接和 Finder / 桌面 / 微信 / 飞书互相粘贴，同名自动生成 `副本` 后缀、跨卷移动自动降级复制+清理），以及行内新建文件夹、重命名、在 Finder 中显示、默认应用打开与系统废纸篓安全删除（带二次确认）。

### 2. 内置 20 合 1 开发者与效率工具箱 + 启动器（`⌘J` / `Ctrl+J`）
点击顶栏极简扳手图标或按 `⌘J`，从右侧平滑展开可拖拽拉宽的辅助抽屉（支持一键宽屏 `⤢`），**完全不遮挡左侧终端**。底层由统一 **`ToolRegistry`** 驱动，内置 **`⊞ 全部 (20)` 启动器**（关键词模糊搜索 + 5 大分类胶囊 + 2 列哑光卡片宫格）与 **顶栏 `★` 自定义置顶**（最多置顶 5 个最高频工具，自动持久化并同步至 `⌘K` 命令面板）：
- **网络排查（5 款）**
  - **本机端口与进程管理**：Rust 原生实时扫描本机 TCP 监听端口、PID、绑定地址与完整命令行，支持开发端口快捷过滤、一键在终端执行 `lsof`，以及带内联二次确认的安全终止（`SIGTERM` / `SIGKILL`）。
  - **DNS 与 SSL 证书体检**：阿里 DoH / Cloudflare DoH 双源查 `A / AAAA / CNAME / MX / TXT / NS` 记录，同步 TLS 握手解析 SSL 证书颁发机构、到期倒计时预警、协议/套件与 SAN 覆盖域名。
  - **IP 纯净度分析（类 `ip.coffee`）**：本机多路出口并行探测 + 任意 IPv4/IPv6 深度体检，展示 **0–100 纯净度环形评分**、家宽 / IDC 识别、ASN/ISP/归属地与 6 项风控矩阵。
  - **域名 WHOIS 查询**：Rust 后端 **RDAP HTTPS 优先 + 43 端口原生 TCP WHOIS 兜底**双轨查询，粘贴 URL 自动剥离根域名，展示到期倒计时、DNSSEC 与 NS 记录。
  - **CIDR 子网掩码计算**：IPv4 起止可用 IP、广播地址、掩码/反掩码、二进制位视图及 **IP 归属实时校验**。
- **编解码与序列化（4 款）**
  - **JSON 序列化分析**：自动反转义日志里的二次转义 JSON，支持格式化/压缩/键排序与可折叠结构树（一键复制 JSONPath）。
  - **JWT 令牌解析与验签**：100% 本地解码 Header / Payload、高亮 `exp` 过期倒计时，并用 Web Crypto 本地校验 `HS256 / HS384 / HS512` 签名（Token 绝不外发）。
  - **URL 编解码**：支持 `encodeURIComponent` / `encodeURI` 双模式编解码与自动拆解 Query 参数键值表。
  - **Base64 编解码**：完整 UTF-8 中文无乱码、支持 URL-Safe 开关及 `data:image/...` 图片内联预览。
- **开发常用（5 款）**
  - **文本 / JSON 智能 Diff**：支持 **左右双列并排（Side-by-Side）与行内合并**一键切换，内置**字符级精准高亮**、**一键 JSON 按键名排序再对比**、可折叠输入区与长相同代码块折叠。
  - **Cron 表达式解析**：5/6 位 Cron 中文自然语言翻译、高频模板与未来 10 次触发时间（本地/UTC 切换）。
  - **Hash / 密码 & UUID 生成器**：纯本地算 `MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512 / HMAC-SHA256`，以及 CSPRNG 强随机密码、**UUID v4 / UUID v7** 与 256-bit 密钥一键生成。
  - **正则表达式实验室**：实时高亮命中片段与捕获分组明细，`g/i/m/s` 标志切换与常用正则模板库。
  - **Unix 时间戳转换**：实时跳动时钟、自动识别 10/13/16 位精度、多时区对照及日期反向转换。
- **金融与财务（4 款）**
  - **个人所得税计算器**：中国现行综合所得累计预扣法本地计算，支持专项附加扣除勾选、**1~12 月逐月实发明细**与**年终奖计税方式省税对比**。
  - **房贷与复利测算器**：等额本息 vs 等额本金对比、**提前还贷省息模拟（缩短年限 vs 减少月供）**与定投复利增长轨迹。
  - **主要货币汇率**：Rust 双源国际市场中间价（`open.er-api.com` + 欧洲央行 `frankfurter.app`，30 分钟缓存 + 离线兜底），12 种主流货币实时联动换算。
  - **BIN 卡号段查询**：仅识别前 6–8 位公开前缀，离线高频库 + `binlist.net` 兜底秒查卡组织与发卡行。
- **生活 / 出行（2 款）**
  - **世界时钟（自定义 5 城）**：默认 **上海、新加坡、洛杉矶、华盛顿（美东 DC）、伦敦** 5 城卡片，自动识别欧美夏令时（`DST`）、50+ 全球城市自由替换持久化与 **跨时区对照滑块（-12h ~ +12h）**。
  - **中国签证免签国家列表**：双视角速查——**中国护照出境（62 项）**覆盖互免/单方面免签/落地签/电子签，以及**外籍来华免签**（30 天单方面免签 50 国 + 240h 过境免签 57 国）。

### 3. Sublime 风格底部多标签文本编辑器 + 异常恢复（`⌘⇧E` / `Ctrl+Shift+E`）
点击右上角单色线性文档图标或按 `⌘⇧E`，在窗口最下方**横跨全宽展开**（支持顶部拖拽调高与一键大视野模式 `⤢`），与左侧文件管理器、中间终端、右侧 20 合 1 工具箱构成**四向互不冲突工作台**：
- **Sublime Hot Exit 异常退出自动恢复**：编辑后 350ms 自动通过 Rust 后端原子写入（`.tmp` + `sync_all` + `rename`）持久化至 `scratchpad/session.json`。无论正常关闭还是异常崩溃强杀，重启后所有未保存草稿、本地文件修改、标签顺序、语言与高度 **100% 自动恢复**。
- **无打扰「最近关闭」持久化回收站（`⌘⇧T`）**：关闭任意有内容标签不弹烦人确认框，自动存入持久化回收站（最多保留 20 条，重启不丢）并在底栏弹出 5.5 秒 **撤销恢复** 条；关闭最后一个标签自动收起抽屉并重置为最小空号 `未命名-1`。
- **轻量 CodeMirror 6 内核 + 全工作台打通**：支持行号、括号匹配、**`⌘D` 多光标编辑**、**`⌘F` 查找替换**、自动换行及 **11 种语言语法高亮**（Plain / JSON / JS / TS / Python / SQL / YAML / Markdown / HTML / CSS / Shell）；支持从左侧文件管理器一键打开编辑、`⌘S` 保存/另存为、一键**发送到当前终端执行**以及一键送入右侧 JSON 分析器。

### 4. 无损递归分屏引擎
- 支持任意层级水平（`⌘⇧D`）与垂直（`⌘D`）分屏及拖拽平滑调节比例。
- 采用布局计算与扁平渲染解耦架构：**新增分屏或关闭分屏绝不会卸载重建已有终端**，历史输出与正在运行的进程 100% 保留不中断。

### 5. 11 套经典配色 + 可视化主题工坊
- 内置 11 套精选暗夜与浅色主题：**Midnight Aurora**、**Solarized Dark**、**Solarized Light**、**Dracula**、**One Dark Pro**、**Gruvbox Dark**、**Obsidian Emerald**、**Tokyo Night**、**Catppuccin Mocha**、**Nord Frost**、**Daylight Paper**。
- 内置 **定制主题工坊**（`⌘,`）：可复制任意预设二次微调、实时预览终端、自定义核心色（外壳自动联动）与完整 16 色 ANSI 调色板，支持 **JSON 一键导入导出**（兼容 NexoTerm / Windows Terminal / xterm 配色格式）。
- 默认采用经典 **方块光标 (`Block`)**（失焦显示镂空方块），可在设置或 `⌘K` 命令面板实时切换竖线/下划线。

### 6. macOS 原生质感与可扩展架构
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
| 展开 / 收起底部多标签编辑器 | `⌘ ⇧ E` | `Ctrl + Shift + E` |
| 恢复最近关闭的有内容草稿 | `⌘ ⇧ T` | `Ctrl + Shift + T`（编辑器内） |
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
│   ├── components/           # TitleBar / FileExplorer / BottomEditor (CodeMirror 6) / SplitPaneContainer / TerminalPane / CommandPalette / SettingsModal
│   │   └── tools/            # ToolsDrawer + ToolRegistry 启动器 + 20 款内置工具（网络 / 编解码 / 开发 / 金融 / 生活）
│   ├── core/                 # Tauri IPC 会话与工具通信桥 (sessionBridge)
│   ├── data/                 # 内置结构化离线参考数据（中国出入境免签列表等）
│   ├── store/                # Zustand 工作区状态、Hot Exit 编辑器会话与递归分屏树管理
│   ├── themes/               # 11 套内置主题 + 主题工坊颜色派生与 JSON 导入解析
│   └── types/                # 完整 TypeScript 类型定义
├── src-tauri/                # Rust (Tauri v2) 原生后端
│   ├── src/session/          # ActiveSession 统一抽象 + 跨平台 LocalPtySession (portable-pty + 实时 CWD)
│   ├── src/editor.rs         # Hot Exit 原子持久化草稿引擎与本地文本安全读写
│   ├── src/fs_manager.rs     # 原生本地文件浏览、文本/图片预览与系统废纸篓安全删除
│   ├── src/tools.rs          # 原生异步工具服务（本机端口管理 / DoH+SSL 证书 / WHOIS / IP 纯净度 / BIN / 双源汇率）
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
- [x] 内置 20 合 1 工具箱（`⌘J`）与 `⊞ 全部 (20)` 启动器 / `★` 自由置顶：本机端口管理、DNS/SSL 证书体检、IP 纯净度、WHOIS、CIDR、JSON、JWT、URL、Base64、智能 Diff、Cron、Hash/密码/UUID、正则实验室、时间戳、个税、房贷/复利、汇率、BIN、5 城世界时钟、中国签证免签列表
- [x] 内置文件管理器（`⌘E`）：终端双向路径同步、收藏目录 `⌘K` 秒切、文本/图片预览与废纸篓安全删除
- [x] 内置底部多标签文本编辑器（`⌘⇧E`）：CodeMirror 6（11 种高亮 / `⌘D` 多光标 / `⌘F` 查找替换）、Rust 原子 Hot Exit 崩溃自动恢复与持久化「最近关闭」回收站（`⌘⇧T`）
- [ ] SSH 主机管理器（密钥 / `~/.ssh/config` 导入 / 跳板机）与 SFTP 远程文件浏览
- [ ] 快捷命令片段库与插件扩展 API
- [ ] AI 终端助手（自然语言转命令、报错智能解释）
- [ ] GitHub Actions 自动构建 macOS + Windows 双平台 Release

## License

MIT © NexoTerm Contributors
