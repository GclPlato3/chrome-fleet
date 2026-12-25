#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { extractConfigFlag, loadConfig } from '../lib/config.mjs';
import { checkTcp, fetchJson } from '../lib/platform.mjs';

async function inspectChromeAccount(account) {
  try {
    const ver = await fetchJson(`http://127.0.0.1:${account.port}/json/version`, {}, 1800);
    const targets = await fetchJson(`http://127.0.0.1:${account.port}/json/list`, {}, 1800);
    const pages = targets
      .filter((t) => t.type === 'page')
      .map((t, index) => ({
        index,
        id: t.id,
        title: t.title || '',
        url: t.url || '',
      }));
    return {
      account: account.key,
      label: account.label,
      port: account.port,
      profileDir: account.profileDir,
      running: true,
      browser: ver.Browser || '',
      pages,
    };
  } catch {
    return {
      account: account.key,
      label: account.label,
      port: account.port,
      profileDir: account.profileDir,
      running: false,
      pages: [],
    };
  }
}

function scanUnportedChromePids(platform = process.platform) {
  const unported = [];
  try {
    if (platform === 'win32') {
      const psScript = [
        '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
        "$procs = @(Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | Select-Object ProcessId, CommandLine)",
        "if ($procs.Count -eq 0) { '[]' } else { ConvertTo-Json -InputObject $procs -Compress }",
      ].join('; ');
      const raw = execFileSync('powershell.exe', ['-NoProfile', '-Command', psScript], {
        encoding: 'utf8',
        windowsHide: true,
        maxBuffer: 10 * 1024 * 1024,
      }).trim();
      const parsed = raw ? JSON.parse(raw) : [];
      const list = Array.isArray(parsed) ? parsed : [parsed];
      for (const p of list) {
        const pid = Number(p.ProcessId);
        const cmd = String(p.CommandLine || '').toLowerCase();
        if (Number.isInteger(pid) && pid > 0 && !cmd.includes('--remote-debugging-port=') && !cmd.includes('--type=')) {
          unported.push(pid);
        }
      }
      return unported;
    }

    const raw = execFileSync('ps', ['-axo', 'pid=,command='], {
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
    });
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const spaceIdx = trimmed.indexOf(' ');
      if (spaceIdx === -1) continue;
      const pid = Number.parseInt(trimmed.slice(0, spaceIdx), 10);
      const cmd = trimmed.slice(spaceIdx + 1);
      const isChrome =
        cmd.includes('Google Chrome.app/Contents/MacOS/Google Chrome') ||
        /\b(google-chrome|chromium)(-stable|-browser)?\b/.test(cmd);
      if (
        Number.isInteger(pid) &&
        pid > 0 &&
        isChrome &&
        !cmd.includes('--type=') &&
        !cmd.includes('--remote-debugging-port=')
      ) {
        unported.push(pid);
      }
    }
  } catch {
    // Non-fatal: process inspection may be restricted in sandboxed environments.
  }
  return unported;
}

async function checkLocalServices(config, portsOverride = null) {
  const known = new Map(config.doctor.localServices.map((s) => [s.port, s]));
  const targets = portsOverride && portsOverride.length > 0
    ? portsOverride.map((port) => known.get(port) || { name: `port-${port}`, host: '127.0.0.1', port })
    : config.doctor.localServices;

  return await Promise.all(
    targets.map(async (svc) => {
      const probe = await checkTcp(svc.host || '127.0.0.1', svc.port, 900);
      return {
        name: svc.name,
        host: svc.host || '127.0.0.1',
        port: svc.port,
        reachable: probe.reachable,
        latency_ms: probe.latency_ms,
        ...(probe.error ? { error: probe.error } : {}),
      };
    })
  );
}

async function cmdStatus(config) {
  const [proxy, localServices, accounts] = await Promise.all([
    config.doctor.proxy
      ? checkTcp(config.doctor.proxy.host, config.doctor.proxy.port, 1200)
      : Promise.resolve(null),
    checkLocalServices(config),
    Promise.all(config.accounts.map(inspectChromeAccount)),
  ]);

  return {
    platform: process.platform,
    config_path: config.sourcePath,
    proxy,
    local_services: localServices,
    chrome_accounts: accounts,
    unported_chrome_pids: scanUnportedChromePids(),
  };
}

async function cmdFindTab(config, keyword) {
  const query = String(keyword || '').trim().toLowerCase();
  if (!query) {
    throw new Error('Usage: find-tab <keyword>');
  }
  const accounts = await Promise.all(config.accounts.map(inspectChromeAccount));
  const matches = [];
  for (const acc of accounts) {
    if (!acc.running) continue;
    for (const page of acc.pages) {
      if (
        page.title.toLowerCase().includes(query) ||
        page.url.toLowerCase().includes(query)
      ) {
        matches.push({
          account: acc.account,
          label: acc.label,
          port: acc.port,
          index: page.index,
          id: page.id,
          title: page.title,
          url: page.url,
        });
      }
    }
  }
  return { keyword, match_count: matches.length, matches };
}

function printHelp() {
  console.log(`chrome-fleet doctor — Health check and cross-profile tab finder

Usage:
  node scripts/doctor.mjs status [--config <path>]
  node scripts/doctor.mjs find-tab <keyword> [--config <path>]
  node scripts/doctor.mjs check-ports <port1> [port2 ...] [--config <path>]
`);
}

async function main() {
  const { configPath, args } = extractConfigFlag(process.argv.slice(2));
  const [cmd = 'status', ...rest] = args;
  if (cmd === 'help' || cmd === '--help' || cmd === '-h') {
    printHelp();
    return;
  }

  const config = loadConfig({ configPath });

  if (cmd === 'status') {
    console.log(JSON.stringify(await cmdStatus(config), null, 2));
    return;
  }
  if (cmd === 'find-tab') {
    console.log(JSON.stringify(await cmdFindTab(config, rest.join(' ')), null, 2));
    return;
  }
  if (cmd === 'check-ports') {
    const ports = rest
      .map((s) => Number.parseInt(s, 10))
      .filter((n) => Number.isInteger(n) && n > 0 && n <= 65535);
    console.log(JSON.stringify(await checkLocalServices(config, ports), null, 2));
    return;
  }
  throw new Error(`Unknown command "${cmd}". Expected: status | find-tab <keyword> | check-ports [port...]`);
}

main().catch((err) => {
  console.error(err?.stack || String(err));
  process.exit(1);
});
