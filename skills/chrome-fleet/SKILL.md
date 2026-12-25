---
name: chrome-fleet
description: >-
  Manage and route across isolated, zero-prompt Chrome profiles configured in
  ~/.config/chrome-fleet/accounts.json via CDP CLI, lazy MCP wrapper, and
  cross-profile doctor tools on Windows and macOS (Chrome 136+).
---

# chrome-fleet Agent Routing Guide

Use this skill whenever automating multiple isolated Chrome accounts without colliding on `SingletonLock` or triggering Chrome 136+ remote debugging prompts.

## Core Commands

Replace `<repo>` with your local checkout path of `chrome-fleet`.

```bash
# List all configured profiles, ports, and open tabs
node "<repo>/scripts/chrome_cdp.mjs" list all

# Check health, optional proxy/localServices, and unported Chrome PIDs
node "<repo>/scripts/doctor.mjs" status

# Locate which profile currently holds a specific tab
node "<repo>/scripts/doctor.mjs" find-tab "<keyword>"

# Ensure an account is running (lazy launch, no-op if already up)
node "<repo>/scripts/chrome_cdp.mjs" ensure <account>

# Open a URL in a specific profile
node "<repo>/scripts/chrome_cdp.mjs" open <account> "<url>"

# Run a JS expression on a tab (prefer batch DOM extraction over click loops)
node "<repo>/scripts/chrome_cdp.mjs" eval <account> <tabIndexOrId> "<jsExpression>"

# Silent file upload without triggering OS file picker dialogs
node "<repo>/scripts/chrome_cdp.mjs" upload <account> <tabIndexOrId> auto "/abs/path/to/file.png"

# Close a tab
node "<repo>/scripts/chrome_cdp.mjs" close <account> <tabIndexOrId>
```

## Best Practices

1. **Discover before assuming**: When the user refers to an already-open page, run `doctor.mjs find-tab "<keyword>"` across all configured accounts before saying the tab is missing.
2. **Never trigger native OS file dialogs**: Always use `chrome_cdp.mjs upload` (which tries `DOM.setFileInputFiles` and falls back to `DataTransfer.drop`) or an MCP `upload_file` tool with `filePaths`.
3. **Prefer batch `eval` scripts for lists/tables**: Avoid one-by-one click + snapshot loops; extract structured JSON in one `eval` call.
4. **Keep profiles isolated**: Keep sensitive personal/work accounts separate from high-volume exploration/research accounts defined in `accounts.json`.
5. **Opt-in permissions only**: Never run `apply_permissions.mjs --yes` unless the user explicitly asks to modify their local Chrome extension or site permission baseline.
