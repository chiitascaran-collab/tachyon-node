// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
// Finds GGUF models on Hugging Face and downloads them with resume and checksum checks.
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');

const HUB = 'https://huggingface.co';
const SPLIT = /^(.*)-(\d{5})-of-(\d{5})\.gguf$/i;
const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
const quantOf = (name) => (name.match(/(?:^|[-._/])((?:UD-)?(?:IQ\d\w*|Q\d(?:_\w+)?|BF16|F16|F32|TQ\d_\d|MXFP4))(?=[-.]|$)/i) || [])[1]?.toUpperCase() || null;

// Join split models into one entry and leave out vision projectors, which can't chat alone.
function groupFiles(tree) {
  const groups = new Map();
  for (const f of tree) {
    if (f.type !== 'file' || !/\.gguf$/i.test(f.path) || /mmproj/i.test(f.path) || /imatrix/i.test(f.path)) continue;
    const m = f.path.match(SPLIT);
    const key = m ? m[1] : f.path;
    if (!groups.has(key)) groups.set(key, { name: path.posix.basename(m ? `${m[1]}.gguf` : f.path), quant: quantOf(m ? `${m[1]}.gguf` : f.path), size: 0, parts: [], expected: m ? +m[3] : 1 });
    const g = groups.get(key);
    g.size += f.size || 0;
    g.parts.push({ path: f.path, size: f.size || 0, sha256: f.lfs?.oid || null });
  }
  return [...groups.values()].filter((g) => g.parts.length === g.expected)
    .map((g) => ({ ...g, parts: g.parts.sort((a, b) => a.path.localeCompare(b.path)) }))
    .sort((a, b) => a.size - b.size);
}

class Hub extends EventEmitter {
  constructor({ fetch, token = () => '', base = HUB }) { super(); this.fetch = fetch; this.token = token; this.base = base; this.active = new Map(); this.seq = 0; }

  // The access token is only ever sent to Hugging Face itself, never to a pasted link's host.
  headers(url, extra = {}) {
    const t = this.token();
    return t && new URL(url).origin === new URL(this.base).origin ? { ...extra, Authorization: `Bearer ${t}` } : extra;
  }

  async json(url) {
    let res;
    try { res = await this.fetch(url, { headers: this.headers(url) }); } catch (e) { throw new Error(`Could not reach Hugging Face. Check your internet connection. (${e.message})`); }
    if (res.status === 401 || res.status === 403) throw new Error('This model needs an access token, or its licence must be accepted on huggingface.co first. Add a token in Settings.');
    if (res.status === 404) throw new Error('No model with that name was found on Hugging Face.');
    if (!res.ok) throw new Error(`Hugging Face returned ${res.status}.`);
    return res.json();
  }

  async search(query, sort = 'downloads') {
    const q = new URLSearchParams({ filter: 'gguf', sort, direction: '-1', limit: '30' });
    if (query.trim()) q.set('search', query.trim());
    const list = await this.json(`${this.base}/api/models?${q}`);
    return list.map((m) => ({ id: m.id, downloads: m.downloads || 0, likes: m.likes || 0, updated: m.lastModified || m.createdAt || null, gated: !!m.gated }));
  }

  async files(id) {
    return groupFiles(await this.json(`${this.base}/api/models/${enc(id)}/tree/main?recursive=true`));
  }

  list() { return [...this.active.values()].map(({ controller, ...d }) => d); }
  cancel(id) { this.active.get(id)?.controller.abort(); }

  // group: an entry from files(). Resolves with the path of the first (or only) file.
  downloadModel(repo, group, dir) {
    const folder = path.join(dir, repo.replace(/[^\w.-]+/g, '_'));
    return this._run(group.name, repo, group.parts.map((p) => ({ url: `${this.base}/${enc(repo)}/resolve/main/${enc(p.path)}`, dest: path.join(folder, path.posix.basename(p.path)), size: p.size, sha256: p.sha256 })));
  }

  downloadUrl(input, dir) {
    let u;
    try { u = new URL(input); } catch { throw new Error('That is not a valid link.'); }
    if (u.protocol !== 'https:') throw new Error('Only https:// links can be downloaded.');
    if (u.hostname === 'huggingface.co') u.pathname = u.pathname.replace('/blob/', '/resolve/');
    const name = path.posix.basename(decodeURIComponent(u.pathname)).replace(/[\\/:*?"<>|]+/g, '_');
    if (!/\.gguf$/i.test(name)) throw new Error('The link must point to a .gguf file.');
    return this._run(name, u.hostname, [{ url: u.href, dest: path.join(dir, name), size: 0, sha256: null }]);
  }

  async _run(name, source, parts) {
    const id = `d${++this.seq}`;
    if ([...this.active.values()].some((d) => d.dest === parts[0].dest)) throw new Error('This file is already downloading.');
    const d = { id, name, source, dest: parts[0].dest, received: 0, total: parts.reduce((s, p) => s + p.size, 0), state: 'downloading', controller: new AbortController() };
    this.active.set(id, d);
    let last = 0;
    const tick = (force) => { if (force || Date.now() - last > 300) { last = Date.now(); this.emit('progress', this.list()); } };
    tick(true);
    try {
      let before = 0;
      for (const p of parts) {
        const size = await this._file(p, d, (n, total) => { d.received = before + n; if (!p.size && total) d.total = total; tick(); });
        before += size;
      }
      return parts[0].dest;
    } finally { this.active.delete(id); tick(true); }
  }

  async _file({ url, dest, size, sha256 }, d, onBytes) {
    if (fs.existsSync(dest) && (!size || fs.statSync(dest).size === size)) { const n = fs.statSync(dest).size; onBytes(n, n); return n; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const part = `${dest}.part`;
    let have = fs.existsSync(part) ? fs.statSync(part).size : 0;
    if (size && have > size) { fs.rmSync(part); have = 0; }
    if (!size || have < size) {
      const res = await this.fetch(url, { headers: this.headers(url, have ? { Range: `bytes=${have}-` } : {}), signal: d.controller.signal });
      if (res.status === 401 || res.status === 403) throw new Error('This download needs an access token, or its licence must be accepted on huggingface.co first.');
      if (res.status === 416) { fs.rmSync(part, { force: true }); throw new Error('The partial download was out of date and has been cleared. Try again.'); }
      if (!res.ok) throw new Error(`The server returned ${res.status} for this file.`);
      if (have && res.status !== 206) have = 0;
      const total = have + (Number(res.headers.get('content-length')) || 0);
      const need = (size || total) - have;
      const free = fs.statfsSync ? (({ bavail, bsize }) => bavail * bsize)(fs.statfsSync(path.dirname(dest))) : Infinity;
      if (need > free) throw new Error(`Not enough disk space: ${(need / 2 ** 30).toFixed(1)} GB needed, ${(free / 2 ** 30).toFixed(1)} GB free.`);
      const out = await fs.promises.open(part, have ? 'a' : 'w');
      try {
        for await (const chunk of res.body) { await out.write(chunk); have += chunk.length; onBytes(have, total); }
      } finally { await out.close(); }
      if (size ? have !== size : total && have !== total) throw new Error('The download was cut short. Start it again to continue from where it stopped.');
    }
    if (sha256) {
      d.state = 'checking';
      const h = crypto.createHash('sha256');
      for await (const c of fs.createReadStream(part)) h.update(c);
      if (h.digest('hex') !== sha256) { fs.rmSync(part); throw new Error('The downloaded file was damaged and has been removed. Try again.'); }
      d.state = 'downloading';
    }
    fs.renameSync(part, dest);
    return have;
  }
}

module.exports = { Hub, groupFiles, quantOf };
