#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
// Downloads the programs the app is packaged with:
//   bin/<os>-<arch>/   llama.cpp's llama-server and llama-quantize, plus uv (sets up Python for training)
//   llama-tools/       llama.cpp's GGUF converter scripts, from the same release
//
//   node scripts/fetch-llama.js                       # this computer's OS and CPU
//   node scripts/fetch-llama.js --os win --arch x64   # os: win | mac | linux
//   node scripts/fetch-llama.js --backend cuda        # win: NVIDIA CUDA build instead of Vulkan; or "cpu"
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

// Pinned so every build is the same. llama.cpp's "latest" release has no program downloads,
// so use a build tag (bNNNNN). Intel Macs: the newest build that still has one.
const LLAMA = 'b13743';
const LLAMA_MAC_INTEL = 'b12939';
const UV = '0.14.0';
const CUDA = '12.4';

const args = {};
process.argv.slice(2).forEach((a, i, all) => { if (a.startsWith('--')) args[a.slice(2)] = all[i + 1]; });
const OS = args.os || { win32: 'win', darwin: 'mac', linux: 'linux' }[process.platform];
const ARCH = args.arch || process.arch;
const BACKEND = args.backend || 'vulkan';
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'bin', `${OS}-${ARCH}`);
const TOOLS = path.join(ROOT, 'llama-tools');
const TAG = OS === 'mac' && ARCH === 'x64' ? LLAMA_MAC_INTEL : LLAMA;

function engineFiles() {
  const cpu = ARCH === 'arm64' ? 'arm64' : 'x64';
  if (OS === 'win') {
    const list = [`llama-${TAG}-bin-win-cpu-${cpu}.zip`];
    if (BACKEND === 'vulkan') list.push(`llama-${TAG}-bin-win-vulkan-${cpu}.zip`);
    if (BACKEND === 'cuda') list.push(`llama-${TAG}-bin-win-cuda-${CUDA}-x64.zip`, `cudart-llama-bin-win-cuda-${CUDA}-x64.zip`);
    return list;
  }
  if (OS === 'mac') return [`llama-${TAG}-bin-macos-${cpu}.tar.gz`];
  if (OS === 'linux') return [`llama-${TAG}-bin-ubuntu-${BACKEND === 'cpu' ? '' : 'vulkan-'}${cpu}.tar.gz`];
  throw new Error(`Unknown --os ${OS}`);
}
function uvFile() {
  const cpu = ARCH === 'arm64' ? 'aarch64' : 'x86_64';
  return { win: `uv-${cpu}-pc-windows-msvc.zip`, mac: `uv-${cpu}-apple-darwin.tar.gz`, linux: `uv-${cpu}-unknown-linux-gnu.tar.gz` }[OS];
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tachyon-'));
function download(url, name) {
  const file = path.join(tmp, name);
  console.log(`Downloading ${name}…`);
  // curl ships with Windows 10+, macOS and Linux, follows redirects and honours proxy settings.
  execFileSync('curl', ['-fsSL', '--retry', '3', '-o', file, url], { stdio: 'inherit' });
  const dir = path.join(tmp, `${name}.d`);
  fs.mkdirSync(dir);
  if (name.endsWith('.zip') && process.platform !== 'win32') execFileSync('unzip', ['-q', '-o', file, '-d', dir], { stdio: 'inherit' });
  // On Windows use the system's own tar: Git's tar cannot open zip files or C:\ paths.
  else execFileSync(process.platform === 'win32' ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar', ['-xf', file, '-C', dir], { stdio: 'inherit' });
  return dir;
}
function flatten(dir, dest, keep) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) flatten(p, dest, keep);
    else if (keep(e.name)) { const t = path.join(dest, e.name); fs.rmSync(t, { force: true }); fs.cpSync(p, t, { verbatimSymlinks: true }); }
  }
}
const isEngine = (n) => /^llama-(server|quantize)(\.exe)?$/.test(n) || /\.(dll|dylib|metal)$/.test(n) || /\.so(\.|$)/.test(n);

try {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of engineFiles()) flatten(download(`https://github.com/ggml-org/llama.cpp/releases/download/${TAG}/${f}`, f), OUT, isEngine);
  flatten(download(`https://github.com/astral-sh/uv/releases/download/${UV}/${uvFile()}`, uvFile()), OUT, (n) => /^uv(\.exe)?$/.test(n));

  const src = path.join(download(`https://codeload.github.com/ggml-org/llama.cpp/tar.gz/refs/tags/${LLAMA}`, 'llama-src.tar.gz'), `llama.cpp-${LLAMA}`);
  fs.rmSync(TOOLS, { recursive: true, force: true });
  fs.mkdirSync(TOOLS);
  for (const n of ['convert_hf_to_gguf.py', 'convert_lora_to_gguf.py', 'conversion', 'gguf-py/gguf', 'LICENSE']) fs.cpSync(path.join(src, n), path.join(TOOLS, n), { recursive: true });

  const ext = OS === 'win' ? '.exe' : '';
  for (const n of ['llama-server', 'llama-quantize', 'uv']) {
    const p = path.join(OUT, n + ext);
    if (!fs.existsSync(p)) throw new Error(`${n} was not in the downloaded files.`);
    if (OS !== 'win') fs.chmodSync(p, 0o755);
  }
  fs.copyFileSync(path.join(src, 'LICENSE'), path.join(OUT, 'LICENSE-llama.cpp.txt'));
  fs.writeFileSync(path.join(OUT, 'VERSION.txt'), `llama.cpp ${TAG}\nuv ${UV}\n`);
  console.log(`Ready: ${path.relative(process.cwd(), OUT)} (llama.cpp ${TAG}, uv ${UV})`);
} catch (e) { console.error(`\n${e.message}`); process.exitCode = 1; } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
