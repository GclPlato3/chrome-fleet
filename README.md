# chrome-fleet

**Zero-prompt multi-account Chrome router, CDP CLI, and lazy MCP wrapper for AI agents on Windows & macOS (Chrome 136+).**

[English](./README.md) · [简体中文](./README.zh-CN.md)

---

## Why `chrome-fleet`?

Starting with **Chrome 136+**, remote debugging is blocked on the default profile directory, new connections can trigger repeated *"Allow remote debugging"* prompts, and parallel AI agents collide on `SingletonLock`.

`chrome-fleet` solves this cleanly with **zero runtime dependencies** (Node.js ≥ 22 built-in `fetch` + `WebSocket`):

| Pain point | Default Chrome / MCP | `chrome-fleet` |
| :--- | :--- | :--- |
| Multi-account isolation | Single locked profile (`SingletonLock`) | Independent `--user-data-dir` + fixed `127.0.0.1` ports |
| Chrome 136+ prompts | Blocked default dir / *"Allow"* popup | Dedicated profile roots — permanently zero-prompt |
| Lazy startup for MCP | Blank browser or manual launch | Launches target account only on first `tools/call` |
| File uploads in agents | Hangs on OS file picker dialog | Dual-path silent upload (`DOM.setFileInputFiles` + `DataTransfer.drop` fallback) |
| External links you click | Opens in random profile or breaks port | Routes to the **most recently active** Chrome window (Win32 Z-order / macOS `lsappinfo`) |
| Wrong window / lost tab | Manual hunting across windows | Cross-profile `find-tab <keyword>` in one command |

## Architecture

```mermaid
flowchart LR
    U[You / External Links] --> R[Native Router<br/>Windows C# / macOS .app]
    A[AI Agents<br/>Claude Code / Codex / Antigravity] --> M[Lazy MCP Wrapper<br/>scripts/mcp_wrapper.mjs]
    A --> C[Zero-dep CDP CLI<br/>scripts/chrome_cdp.mjs]
    R --> P1["Profile: work (127.0.0.1:9333)"]
    R --> P2["Profile: research (127.0.0.1:9334)"]
    M --> P1
    C --> P1
    C --> P2
    C --> D[Doctor / find-tab<br/>scripts/doctor.mjs]
```

## Quick Start

### 1. Prerequisites
- **Node.js ≥ 22** (uses native `fetch` and `WebSocket` — no `npm install` needed)
- **Google Chrome** installed normally
- **macOS router only**: built-in `python3` and `osacompile`
- **Windows router only**: built-in .NET Framework 4 `csc.exe` (no Visual Studio needed)

### 2. Create your config (never committed)

```bash
node scripts/chrome_cdp.mjs init
```

This creates `~/.config/chrome-fleet/accounts.json` from [config/accounts.example.json](./config/accounts.example.json). Edit your account keys, labels, ports, and optional `profileDir` / `profileDirWin` / `profileDirMac` overrides.

By default (`"profileDir": null`), profiles live cleanly in OS-standard isolated folders:
- **Windows**: `%LOCALAPPDATA%\ChromeFleet\<key>`
- **macOS**: `~/Library/Application Support/ChromeFleet/<key>`
- **Linux**: `~/.local/share/chrome-fleet/<key>`

### 3. Use the CLI (Windows / macOS / Linux)

```bash
# List running status and open tabs across all configured accounts
node scripts/chrome_cdp.mjs list all

# Launch an account on demand (no-op if already listening)
node scripts/chrome_cdp.mjs ensure work

# Open a URL and get its target metadata JSON
node scripts/chrome_cdp.mjs open research "https://example.com"

# Evaluate JS in tab 0 (or target ID prefix)
node scripts/chrome_cdp.mjs eval research 0 "document.title"

# Silent file upload (auto-finds file input across shadow DOM & same-origin iframes; falls back to DataTransfer.drop)
node scripts/chrome_cdp.mjs upload work 0 "auto" /abs/path/to/file.png

# Search open tabs across every configured Chrome profile
node scripts/doctor.mjs find-tab "github"

# Full health check (configured ports, optional proxy/localServices, unported Chrome PIDs)
node scripts/doctor.mjs status
```

## Native Profile Picker & Active-Window Router

### Windows (`windows/`)

Build a zero-console native WinForms picker + Win32 Z-order router using the built-in .NET compiler:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\windows\build-router.ps1
.\dist\chrome-router.exe --status
```

- **Click icon (no URL)**: opens a native profile picker showing real profile avatars, `● Running` pills, keyboard shortcuts (`1`–`9`, arrows, `Enter`, `Esc`), and `Shift+Click` / `+ New Window`.
- **Click external link**: inspects real Win32 `EnumWindows` Z-order (`Chrome_WidgetWin_1`) and routes the URL directly to the most recently active Chrome Fleet window (falls back to `~/.config/chrome-fleet/last-account.json` when all are closed).
- **Optional Desktop shortcut / Default Browser registration** (per-user `HKCU` only, no admin required, reversible with `-Uninstall`):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\windows\register-default-browser.ps1 -ShortcutOnly
# Or register HTTP/HTTPS handler selectable in Windows Settings -> Default apps:
powershell -NoProfile -ExecutionPolicy Bypass -File .\windows\register-default-browser.ps1 -RegisterProtocol
```

### macOS (`macos/`)

Build `~/Applications/Chrome Fleet Router.app` using macOS built-in `osacompile`:

```bash
chmod +x macos/install-macos-app.sh macos/chrome-router.py
./macos/install-macos-app.sh
python3 macos/chrome-router.py --status
```

- **Click the app icon (`on run`)**: opens a native macOS picker dialog with running indicators and pre-selects the MRU profile.
- **Click external link (`on open location`)**: delivers Apple Event URLs properly (unlike naive shell wrappers!), finds the frontmost/MRU Chrome Fleet process via `lsappinfo` Z-order, and opens the tab via CDP `/json/new` so macOS never triggers `SingletonLock` collisions.
- **Optional**: set it as your default browser under **System Settings → Desktop & Dock → Default web browser → Chrome Fleet Router**.

## MCP Integration (Lazy-Launch per Account)

Wire any MCP client (Claude Code, Codex, Antigravity, Cursor, etc.) to `scripts/mcp_wrapper.mjs`. Chrome only starts when the agent actually invokes `tools/call`.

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

It automatically reuses a globally installed `chrome-devtools-mcp` if present, or falls back to `npx -y chrome-devtools-mcp@latest`. Pass `--no-extensions` to omit `--categoryExtensions`.

## Agent Skill

A reusable generic skill is included at [skills/chrome-fleet/SKILL.md](./skills/chrome-fleet/SKILL.md) so coding agents know when to route tasks across profiles, run `find-tab`, and use silent uploads instead of OS file dialogs.

## Security & Opt-In Baseline

- **Localhost only**: CDP endpoints bind to `127.0.0.1`. Do not expose these ports on a LAN or public interface.
- **No cookie copying**: Never copy Chrome `Cookies` across profile directories (breaks platform app-bound encryption). Sign in once per isolated profile and let Chrome persist the session naturally.
- **Opt-in permissions helper**: [scripts/apply_permissions.mjs](./scripts/apply_permissions.mjs) can configure Developer Mode, extension access flags, or site download/clipboard/popup defaults — it **does nothing unless you explicitly pass `--yes` and the exact option flags** you want, and it never alters OS password/biometric locks. Only use on trusted local developer profiles.

## Development & Tests

```bash
npm test
```

## License

[MIT](./LICENSE)
