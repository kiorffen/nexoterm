# NexoTerm Architecture & Design Decisions

记录项目演进中的关键架构与交互约定，便于后续迭代保持一致的设计品味。

---

## ADR-001 · 多工具导航交互演进（Tools Drawer Navigation）

- **状态**：已实施（`v0.4.0` 落地，`v0.5.0` 已平滑扩展至 **20 个内置工具**，充分验证 `ToolRegistry` 架构可扩展性）
- **历史方案（≤ 5 个工具）**：抽屉顶部水平平铺 Tab（早期为 `BIN 查询`、`IP 纯净度`、`JSON 分析`）。
- **现行方案（方案 A：置顶高频栏 + 全部工具启动器 `⊞`）**：
  1. 顶栏左侧固定 **`⊞ 全部 (N)`** 按钮，右侧仅展示用户手动置顶（Pin ★，最多 5 个，持久化到 `settings.json` 的 `pinnedTools`，默认 `["json", "ip", "whois", "bin"]`）的高频工具；若当前打开了未置顶工具，则在最右侧临时显示其高亮芯片并支持一键 ★ 置顶。
  2. 点击 `⊞ 全部` 切换抽屉为**工具启动器视图**：顶部即时模糊搜索框 + 分类筛选胶囊（网络 / 编解码 / 开发 / 金融 / 生活/出行）+ 2 列哑光卡片宫格（每张卡片支持 ★ 一键置顶/取消置顶）。
  3. 底层抽象统一的 **`ToolRegistry`** 注册表（`src/components/tools/toolRegistry.ts`：`id / name / shortName / description / icon / category / keywords`），新增工具自动同步至启动器、顶栏置顶与 `⌘K` 全局命令面板。
