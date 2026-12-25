<p align="center">
  <img src="./assets/hero-banner.png" alt="chrome-fleet — Zero-prompt multi-account Chrome router, CDP CLI & lazy MCP wrapper" width="100%" />
</p>

<h1 align="center">chrome-fleet</h1>

<p align="center">
  <strong>Zero-prompt multi-account Chrome router, CDP CLI, and lazy MCP wrapper for AI agents on Windows &amp; macOS (Chrome 136+).</strong><br/>
  <strong>面向 Windows &amp; macOS 的零弹窗多账号 Chrome 路由、无依赖 CDP CLI 与 MCP 懒启动工具箱（适配 Chrome 136+）。</strong>
</p>

<p align="center">
  <a href="https://github.com/GclPlato3/chrome-fleet/actions"><img src="https://github.com/GclPlato3/chrome-fleet/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A522%20(0%20deps)-339933?logo=node.js&logoColor=white" alt="Node.js >= 22" />
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-0284c7" alt="Platforms" />
  <img src="https://img.shields.io/badge/Chrome-136%2B%20Zero--Prompt-4285F4?logo=googlechrome&logoColor=white" alt="Chrome 136+" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-f59e0b" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="./README.md">English</a> · <a href="./README.zh-CN.md">简体中文完整版</a> · <a href="./skills/chrome-fleet/SKILL.md">Agent SKILL.md</a> · <a href="https://github.com/GclPlato3/chrome-fleet/actions">Windows Release Artifact</a>
</p>

---

## Why `chrome-fleet`? / 为什么需要它？

Starting with **Chrome 136+**, remote debugging is blocked on the default profile directory, external connections can trigger repeated *"Allow remote debugging"* prompts, and parallel AI agents collide on `SingletonLock`.

从 **Chrome 136+** 起，默认用户目录禁止远程调试、外部连接频繁弹窗确认，多 Agent 并发还会争抢 `SingletonLock`。`chrome-fleet` **零运行时依赖**（仅使用 Node.js ≥ 22 内置 `fetch` + `WebSocket`），一次性打通人工浏览与 AI Agent 自动化：

| Pain point / 痛点 | Default Chrome / MCP | `chrome-fleet` |
| :--- | :--- | :--- |
| Multi-account isolation / 多账号隔离 | Single locked profile (`SingletonLock`) | Independent `--user-data-dir` + fixed `127.0.0.1` ports |
| Chrome 136+ prompts / 远程调试弹窗 | Blocked default dir / *"Allow"* popup | Dedicated profile roots — permanently zero-prompt |
| Lazy MCP startup / MCP 懒启动 | Manual launch or blank temp window | Launches target profile only on first `tools/call` |
| File uploads in agents / 网页传图 | Hangs on OS file picker dialog | Silent dual-path upload (`DOM.setFileInputFiles` + `DataTransfer.drop`) |
| Clicked external links / 外部链接跳转 | Random profile or drops debug port | Routes to the **most recently active** window (Win32 Z-order / macOS `lsappinfo`) |
| Lost tab / 找错窗口 | Hunt manually across windows | One-shot cross-profile `find-tab <keyword>` |

## Architecture / 三层协同架构

![chrome-fleet architecture diagram](./assets/architecture.png)

## Native Profile Picker &amp; Active-Window Router / 原生选号面板与跟窗路由

![chrome-fleet native picker preview for Windows and macOS](./assets/picker-preview.png)

---

## Quick Start / 快速开始

### 1. Prerequisites / 环境要求
- **Node.js ≥ 22** (uses built-in `fetch` and `WebSocket` — no `npm install` needed / 零依赖)
- **Google Chrome** installed normally
- **Windows router only**: built-in .NET Framework 4 `csc.exe` (no Visual Studio needed)
- **macOS router only**: built-in `python3` and `osacompile`

### 2. Create your config (never committed) / 初始化配置

```bash
node scripts/chrome_cdp.mjs init
```

This creates `~/.config/chrome-fleet/accounts.json` from [config/accounts.example.json](./config/accounts.example.json). Set `"locale": "zh"` to switch picker dialogs to Chinese.

By default (`"profileDir": null`), isolated profiles live in OS-standard folders:
- **Windows**: `%LOCALAPPDATA%\ChromeFleet\<key>`
- **macOS**: `~/Library/Application Support/ChromeFleet/<key>`
- **Linux**: `~/.local/share/chrome-fleet/<key>`

### 3. CLI commands / 常用命令 (Windows / macOS / Linux)

```bash
# List running status and open tabs across all configured accounts
node scripts/chrome_cdp.mjs list all

# Launch an account on demand (no-op if already listening)
node scripts/chrome_cdp.mjs ensure work

# Open a URL and get its target metadata JSON
node scripts/chrome_cdp.mjs open research "https://example.com"

# Evaluate JS in tab 0 (or target ID prefix)
node scripts/chrome_cdp.mjs eval research 0 "document.title"

# Silent file upload (shadow DOM & same-origin iframes + DataTransfer.drop fallback)
node scripts/chrome_cdp.mjs upload work 0 "auto" /abs/path/to/file.png

# Search open tabs across every configured Chrome profile
node scripts/doctor.mjs find-tab "github"

# Health check (configured ports, optional proxy/localServices, unported Chrome PIDs)
node scripts/doctor.mjs status
```

---

## Platform Setup / 原生选号路由器安装

### Windows (`windows/`)

Build a zero-console native WinForms picker + Win32 Z-order router with the built-in .NET compiler (or grab the prebuilt artifact from [GitHub Actions](https://github.com/GclPlato3/chrome-fleet/actions)):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\windows\build-router.ps1
.\dist\chrome-router.exe --status

# Optional: Desktop shortcut or per-user HKCU Default Browser registration (no admin required, -Uninstall reverses it)
powershell -NoProfile -ExecutionPolicy Bypass -File .\windows\register-default-browser.ps1 -ShortcutOnly
powershell -NoProfile -ExecutionPolicy Bypass -File .\windows\register-default-browser.ps1 -RegisterProtocol
```

- **Click icon (no URL)**: opens the native profile picker with real avatars, `● Running` pills, keyboard shortcuts (`1`–`9`, arrows, `Enter`, `Esc`), and `Shift+Click` / `+ New Window`.
- **Click external link**: inspects Win32 `EnumWindows` Z-order (`Chrome_WidgetWin_1`) and routes directly to the most recently active Chrome Fleet window (falls back to `~/.config/chrome-fleet/last-account.json` when all are closed).

### macOS (`macos/`)

Build `~/Applications/Chrome Fleet Router.app` using macOS built-in `osacompile`:

```bash
chmod +x macos/install-macos-app.sh macos/chrome-router.py
./macos/install-macos-app.sh
python3 macos/chrome-router.py --status
```

- **Click the app icon (`on run`)**: opens a native macOS picker dialog with running indicators and MRU pre-selected.
- **Click external link (`on open location`)**: handles Apple Event URLs properly, finds the frontmost/MRU Chrome Fleet process via `lsappinfo visibleProcessList`, and opens the tab via CDP `PUT /json/new` so macOS never triggers `SingletonLock` collisions.
- **Optional**: set it as your default browser under **System Settings → Desktop &amp; Dock → Default web browser → Chrome Fleet Router**.

---

## MCP Integration (Lazy-Launch per Account) / MCP 懒启动集成

Wire any MCP client (Claude Code, Codex, Antigravity, Cursor, etc.) to `scripts/mcp_wrapper.mjs`. Chrome launches only on the first `tools/call`.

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

Reuses a globally installed `chrome-devtools-mcp` if present, or falls back to `npx -y chrome-devtools-mcp@latest`. Pass `--no-extensions` to omit `--categoryExtensions`.

## Agent Skill

A reusable generic skill is included at [skills/chrome-fleet/SKILL.md](./skills/chrome-fleet/SKILL.md) so coding agents know when to run `find-tab`, route tasks across isolated profiles, and use silent uploads instead of OS file dialogs.

## Security &amp; Opt-In Baseline / 安全边界

- **Localhost only / 仅限本机回环**：CDP endpoints bind to `127.0.0.1`. Do not expose these ports on a LAN or public network.
- **No cookie copying / 禁止跨目录拷 Cookies**：Sign in once per isolated profile and let Chrome persist the session naturally (modern Chrome binds cookies to profile paths).
- **Opt-in permissions helper / 默认禁用激进权限脚本**：[scripts/apply_permissions.mjs](./scripts/apply_permissions.mjs) does **nothing** unless you explicitly pass `--yes` and the exact option flags (`--dev-mode`, `--extensions`, `--site-permissions`, or `--all`). It never touches OS password/biometric locks.

## Development &amp; Tests

```bash
npm test
```

## License

[MIT](./LICENSE)
