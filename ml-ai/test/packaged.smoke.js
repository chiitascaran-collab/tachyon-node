// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
// Starts the app electron-builder just packaged and checks that the window works and that the
// bundled engine runs. Uses only Chrome's debugging port, so it needs no extra packages.
'use strict';
const assert = require('assert');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dist = path.join(__dirname, '..', 'dist');
const find = (dir, test) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (test(p, e)) return p; if (e.isDirectory() && !e.name.endsWith('.asar')) { const f = find(p, test); if (f) return f; } } return null; };
const exe = {
  win32: () => path.join(dist, 'win-unpacked', 'tachyon-node-ml-ai.exe'),
  linux: () => path.join(dist, 'linux-unpacked', 'tachyon-node-ml-ai'),
  darwin: () => find(dist, (p, e) => e.isFile() && path.basename(path.dirname(p)) === 'MacOS' && !p.includes('Helper')),
}[process.platform]();
const PORT = 9333;
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'tachyon-smoke-'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  assert.ok(exe && fs.existsSync(exe), `packaged app not found: ${exe}`);
  const app = spawn(exe, [`--remote-debugging-port=${PORT}`, '--no-sandbox'], { env: { ...process.env, TACHYON_USER_DATA: data }, stdio: 'inherit' });
  try {
    let page;
    for (let i = 0; i < 60 && !page; i++) { await wait(500); page = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null); }
    assert.ok(page, 'the window did not open');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0;
    const evaluate = (expression) => new Promise((resolve, reject) => {
      const me = ++id;
      const on = (m) => { const d = JSON.parse(m.data); if (d.id !== me) return; ws.removeEventListener('message', on); if (d.result.exceptionDetails) reject(new Error(d.result.exceptionDetails.exception?.description)); else resolve(d.result.result.value); };
      ws.addEventListener('message', on);
      ws.send(JSON.stringify({ id: me, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
    });
    await wait(1500);
    const info = await evaluate('window.tachyon.info()');
    console.log(info.name, info.version, info.serverPath);
    assert.match(info.serverPath || '', /llama-server/);
    assert.match(await evaluate("document.getElementById('version').textContent"), /Version \d/);
    const status = await evaluate('window.tachyon.trainStatus()');
    assert.strictEqual(status.ok, !(process.platform === 'darwin' && process.arch === 'x64'));
    const out = execFileSync(info.serverPath, ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], cwd: path.dirname(info.serverPath) });
    console.log('Engine starts.', out.trim());
    const resources = path.dirname(path.dirname(info.serverPath));
    for (const f of ['trainer/train.py', 'llama-tools/convert_hf_to_gguf.py', 'llama-tools/gguf-py/gguf/__init__.py']) assert.ok(fs.existsSync(path.join(resources, f)), `${f} is missing from the package`);
    ws.close();
    console.log('Packaged app works.');
  } finally { app.kill(); await wait(1500); fs.rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); }
})().then(() => process.exit(0), (e) => { console.error('FAILED:', e.stack); process.exit(1); });
