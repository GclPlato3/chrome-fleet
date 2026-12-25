<p align="center">
  <img src="./assets/hero-banner.png" alt="chrome-fleet — 零弹窗多账号 Chrome 路由、CDP CLI 与 MCP 懒启动工具箱" width="100%" />
</p>

<h1 align="center">chrome-fleet</h1>

<p align="center">
  <strong>面向 Windows 和 macOS 的零弹窗多账号 Chrome 路由、CDP CLI 与 MCP 懒启动工具箱（适配 Chrome 136+）。</strong><br/>
  <em>Zero-prompt multi-account Chrome router, CDP CLI &amp; lazy MCP wrapper for AI agents.</em>
</p>

<p align="center">
  <a href="https://github.com/GclPlato3/chrome-fleet/actions"><img src="https://github.com/GclPlato3/chrome-fleet/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A522%20(0%20deps)-339933?logo=node.js&logoColor=white" alt="Node.js >= 22" />
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-0284c7" alt="Platforms" />
  <img src="https://img.shields.io/badge/Chrome-136%2B%20Zero--Prompt-4285F4?logo=googlechrome&logoColor=white" alt="Chrome 136+" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-f59e0b" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="./README.md">English / 双语主页</a> · <a href="./README.zh-CN.md">简体中文</a> · <a href="./skills/chrome-fleet/SKILL.md">Agent SKILL.md</a> · <a href="https://github.com/GclPlato3/chrome-fleet/actions">Windows 编译产物下载</a>
</p>

---

## 解决什么痛点？

从 **Chrome 136+** 开始，默认用户目录禁止开启远程调试，重复连接会不断弹窗要求点 *Allow*，多 Agent 并发还会争抢 `SingletonLock`。`chrome-fleet` **零运行时依赖**（仅使用 Node.js ≥ 22 内置 `fetch` / `WebSocket`），同时支持 **Windows 和 macOS**：

| 痛点 | 默认 Chrome / MCP | `chrome-fleet` |
| :--- | :--- | :--- |
| 多账号隔离 | 单目录锁死（`SingletonLock`） | 独立 `--user-data-dir` + 固定 `127.0.0.1` 端口 |
| Chrome 136+ 弹窗 | 禁用默认目录 / 频繁弹确认框 | 独立档案目录，永久零弹窗 |
| MCP 懒启动 | 需提前手动打开浏览器 | 首次调用 `tools/call` 时才按需拉起对应账号 |
| 网页上传文件 | 点击按钮弹出系统文件框卡死 Agent | 双路静默上传（`DOM.setFileInputFiles` 兜底 `DataTransfer.drop`） |
| 外部链接跳转 | 乱跳档案或冲掉调试端口 | 按真实窗口 Z-Order 自动投递给**最近操作**的窗口（Win32 / macOS `lsappinfo`） |
| 找错窗口 / 标签页 | 人工逐窗翻找 | 一条 `find-tab <关键词>` 跨所有档案定位 |

## 三层协同架构

![chrome-fleet 三层协同架构图](./assets/architecture.png)

## 原生选号器与跟窗路由预览

![chrome-fleet Windows 与 macOS 原生选号器预览](./assets/picker-preview.png)

---

## 快速开始

### 1. 环境要求
- **Node.js ≥ 22**（零依赖，无需 `npm install`）
- **Google Chrome**
- **Windows 原生选号路由器**：系统自带 .NET Framework 4 `csc.exe`（无需装 Visual Studio）
- **macOS 原生选号路由器**：系统自带 `python3` 与 `osacompile`

### 2. 初始化配置（不会被 Git 提交）

```bash
node scripts/chrome_cdp.mjs init
```

会在 `~/.config/chrome-fleet/accounts.json` 生成配置（模板见 [config/accounts.example.json](./config/accounts.example.json)）。将 `"locale"` 改为 `"zh"` 可切换选号器为中文界面。

留空 `"profileDir": null` 时，自动存放在各系统标准隔离目录：
- **Windows**：`%LOCALAPPDATA%\ChromeFleet\<key>`
- **macOS**：`~/Library/Application Support/ChromeFleet/<key>`
- **Linux**：`~/.local/share/chrome-fleet/<key>`

### 3. 跨平台 CLI 常用命令

```bash
# 查看所有账号运行状态和标签页
node scripts/chrome_cdp.mjs list all

# 按需拉起账号（已在运行则秒返回）
node scripts/chrome_cdp.mjs ensure work

# 打开网页并返回 CDP target JSON
node scripts/chrome_cdp.mjs open research "https://example.com"

# 在指定标签页执行 JS
node scripts/chrome_cdp.mjs eval research 0 "document.title"

# 零弹窗上传文件（自动穿透 shadow DOM 与同源 iframe，失败兜底 DataTransfer.drop）
node scripts/chrome_cdp.mjs upload work 0 "auto" /abs/path/to/file.png

# 跨所有已配置档案搜索标签页
node scripts/doctor.mjs find-tab "github"

# 健康巡检（端口状态、可选代理/本地服务探测、未带调试端口的 Chrome PID）
node scripts/doctor.mjs status
```

---

## 原生选号器与“跟随最近窗口”默认浏览器路由

### Windows（`windows/`）

```powershell
# 编译零黑框原生 WinForms 选号器 + Win32 Z-Order 路由器
powershell -NoProfile -ExecutionPolicy Bypass -File .\windows\build-router.ps1
.\dist\chrome-router.exe --status

# 可选：创建桌面快捷方式 / 注册为 HKCU 默认浏览器选项（无需管理员，-Uninstall 可完全卸载）
powershell -NoProfile -ExecutionPolicy Bypass -File .\windows\register-default-browser.ps1 -ShortcutOnly
powershell -NoProfile -ExecutionPolicy Bypass -File .\windows\register-default-browser.ps1 -RegisterProtocol
```

- **直接点图标**：弹出类原生选号面板，读取真实头像和 `● 已打开` 状态，支持数字键 `1`–`9`、方向键、`Enter`、`Esc` 和 `Shift+点击` 开新窗。
- **点击外部链接**：通过 Win32 `EnumWindows` 读取真实 Z-Order，投递到最近操作的 Chrome 档案（全部关闭时回退到 `last-account.json`）。

### macOS（`macos/`）

```bash
chmod +x macos/install-macos-app.sh macos/chrome-router.py
./macos/install-macos-app.sh
python3 macos/chrome-router.py --status
```

- 构建 `~/Applications/Chrome Fleet Router.app`，通过 AppleScript `on run`（弹原生选号框）+ `on open location`（正确接收系统外部链接 Apple Event）。
- 路由外部链接时通过 `lsappinfo visibleProcessList` 判定最前/最近使用的 Chrome 档案，已运行时直接走 CDP `PUT /json/new` 开新页，避免 macOS 触发 `SingletonLock` 冲突。
- 可选：在 **系统设置 → 桌面与程序坞 → 默认网页浏览器** 中选择 `Chrome Fleet Router`。

---

## MCP 懒启动配置（Claude Code / Codex / Antigravity 等）

```json
{
  "mcpServers": {
    "chrome-work": {
      "command": "node",
      "args": ["/absolute/path/to/chrome-fleet/scripts/mcp_wrapper.mjs", "--account=work"]
    },
    "chrome-research": {
      "command": "node",
      "args": ["/absolute/path/to/chrome-fleet/scripts/mcp_wrapper.mjs", "--account=research"]
    }
  }
}
```

## 安全与 Opt-in 说明

- **仅绑定 `127.0.0.1`**：切勿将远程调试端口暴露到局域网或公网。
- **不要跨目录拷贝 Cookies**：现代 Chrome 对 Cookies 有路径绑定加密，请在各独立档案中正常登录一次。
- **权限基线脚本默认禁用**：[scripts/apply_permissions.mjs](./scripts/apply_permissions.mjs) 必须显式传入 `--yes` 和具体参数（如 `--dev-mode` / `--extensions` / `--site-permissions`）才会执行，且不会触碰系统密码/生物识别锁。

## 许可证

[MIT](./LICENSE)
