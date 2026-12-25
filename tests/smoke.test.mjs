import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  defaultProfileDirForKey,
  expandPath,
  initConfig,
  loadConfig,
  REPO_ROOT,
  resolveAccount,
  validateAndNormalizeConfig,
} from '../lib/config.mjs';
import { buildChromeLaunchArgs } from '../lib/platform.mjs';

test('defaultProfileDirForKey returns OS-native isolated paths', () => {
  assert.match(defaultProfileDirForKey('work', 'win32'), /ChromeFleet[\\/]work$/);
  assert.match(defaultProfileDirForKey('work', 'darwin'), /Library[\\/]Application Support[\\/]ChromeFleet[\\/]work$/);
  assert.match(defaultProfileDirForKey('work', 'linux'), /chrome-fleet[\\/]work$/);
});

test('expandPath expands home and env vars cleanly', () => {
  const expanded = expandPath('~/test-profile');
  assert.ok(expanded.endsWith(path.join('test-profile')));
  assert.ok(!expanded.startsWith('~'));
});

test('validateAndNormalizeConfig enforces unique keys/ports and resolves defaults', () => {
  const cfg = validateAndNormalizeConfig({
    defaultAccount: 'research',
    accounts: [
      { key: 'Work', port: 9401, label: 'Work Account' },
      { key: 'research', port: 9402, profileDirMac: '~/custom/mac-research', profileDirWin: '%LOCALAPPDATA%\\Custom\\Research' },
    ],
  }, null, 'darwin');

  assert.equal(cfg.defaultAccount, 'research');
  assert.equal(resolveAccount(cfg, 'work').port, 9401);
  assert.match(resolveAccount(cfg, 'research').profileDir, /custom[\\/]mac-research$/);

  assert.throws(() => validateAndNormalizeConfig({
    accounts: [
      { key: 'a', port: 9401 },
      { key: 'b', port: 9401 },
    ],
  }), /Duplicate port/);

  assert.throws(() => validateAndNormalizeConfig({
    accounts: [
      { key: 'dup', port: 9401 },
      { key: 'dup', port: 9402 },
    ],
  }), /Duplicate account key/);
});

test('buildChromeLaunchArgs includes isolation and remote debugging flags', () => {
  const args = buildChromeLaunchArgs(
    { key: 'work', port: 9333, profileDir: '/tmp/work', extraArgs: ['--lang=en-US'] },
    { initialUrl: 'https://example.com', newWindow: true }
  );
  assert.ok(args.includes('--remote-debugging-port=9333'));
  assert.ok(args.includes('--user-data-dir=/tmp/work'));
  assert.ok(args.includes('--lang=en-US'));
  assert.ok(args.includes('--new-window'));
  assert.equal(args.at(-1), 'https://example.com');
});

test('CLI init, list, and find-tab work against a mocked CDP endpoint', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-fleet-test-'));
  const cfgPath = path.join(tmpDir, 'accounts.json');

  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/json/version') {
      res.end(JSON.stringify({ Browser: 'Chrome/136.0.0.0-mock' }));
      return;
    }
    if (req.url === '/json/list') {
      res.end(JSON.stringify([
        { id: 'tab-1', type: 'page', title: 'Example Dashboard', url: 'https://example.com/app' },
        { id: 'sw-1', type: 'service_worker', title: 'Worker', url: 'https://example.com/sw.js' },
      ]));
      return;
    }
    res.statusCode = 404;
    res.end('{}');
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const initRes = initConfig({ targetPath: cfgPath });
    assert.equal(initRes.created, true);
    assert.equal(initConfig({ targetPath: cfgPath }).created, false);

    fs.writeFileSync(cfgPath, JSON.stringify({
      defaultAccount: 'mock',
      accounts: [{ key: 'mock', label: 'Mock', port }],
      doctor: { proxy: null, localServices: [{ name: 'Mock CDP', host: '127.0.0.1', port }] },
    }));

    const loaded = loadConfig({ configPath: cfgPath });
    assert.equal(loaded.accounts.length, 1);

    const cliPath = path.join(REPO_ROOT, 'scripts', 'chrome_cdp.mjs');
    const doctorPath = path.join(REPO_ROOT, 'scripts', 'doctor.mjs');

    const { stdout: listRaw } = await execFileAsync(process.execPath, [cliPath, 'list', 'all', '--config', cfgPath], { encoding: 'utf8' });
    const listOut = JSON.parse(listRaw);
    assert.equal(listOut.length, 1);
    assert.equal(listOut[0].running, true);
    assert.equal(listOut[0].pages.length, 1);
    assert.equal(listOut[0].pages[0].title, 'Example Dashboard');

    const { stdout: findRaw } = await execFileAsync(process.execPath, [doctorPath, 'find-tab', 'dashboard', '--config', cfgPath], { encoding: 'utf8' });
    const findOut = JSON.parse(findRaw);
    assert.equal(findOut.match_count, 1);
    assert.equal(findOut.matches[0].account, 'mock');

    const { stdout: statusRaw } = await execFileAsync(process.execPath, [doctorPath, 'status', '--config', cfgPath], { encoding: 'utf8' });
    const statusOut = JSON.parse(statusRaw);
    assert.equal(statusOut.local_services[0].reachable, true);
    assert.equal(statusOut.chrome_accounts[0].running, true);

    const permPath = path.join(REPO_ROOT, 'scripts', 'apply_permissions.mjs');
    await assert.rejects(() => execFileAsync(process.execPath, [permPath, 'all', '--dev-mode', '--config', cfgPath]));
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
