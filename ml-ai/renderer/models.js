// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
// Models page: the local library, Hugging Face search and downloads.
'use strict';
/* exported renderLibrary, showInfo */
/* global api, $, esc, state, pages, fmtSize, fmtTime, baseName, toast, cleanErr, attempt, showDialog, goTo, modelName, chat, refreshBaseList */
function renderLibrary() {
  $('modelEmpty').hidden = state.library.length > 0;
  $('modelTable').hidden = !state.library.length;
  $('welcomeEmpty').hidden = state.library.some((m) => !m.adapter);
  const body = $('modelList');
  body.innerHTML = '';
  for (const m of [...state.library].sort((a, b) => b.addedAt - a.addedAt)) {
    const tr = document.createElement('tr');
    const tags = [m.source === 'trained' ? '<span class="tag good">Trained here</span>' : '', m.missing ? '<span class="tag bad">File missing</span>' : '', m.templateOk === false ? '<span class="tag warn">Chat format fixed automatically</span>' : ''].join('');
    tr.innerHTML = `<td><div class="name" title="${esc(m.path)}">${esc(modelName(m.path))}</div>${tags}</td>
      <td>${esc(m.adapter ? 'Adapter' : [m.architecture, m.sizeLabel].filter(Boolean).join(' '))}</td><td>${esc(m.quantization || '')}</td><td class="num">${fmtSize(m.sizeBytes)}</td>
      <td class="acts">${m.adapter || m.missing ? '' : '<button class="btn small primary" data-a="chat">Chat</button>'}<button class="btn small" data-a="info">Details</button><button class="btn small" data-a="remove">Remove</button></td>`;
    tr.onclick = (e) => {
      const a = e.target.dataset?.a;
      if (a === 'chat') { goTo('chat'); $('modelA').value = m.path; chat.load('a'); }
      if (a === 'info') showInfo(m.path);
      if (a === 'remove') removeModel(m);
    };
    body.appendChild(tr);
  }
  chat.renderPickers();
  refreshBaseList();
}

function removeModel(m) {
  const el = showDialog('Remove this model?', `<p>${esc(modelName(m.path))}</p><label class="check"><input type="checkbox" id="alsoFile" ${m.missing ? 'disabled' : ''}/> Also move the file (${fmtSize(m.sizeBytes)}) to the ${state.info.platform === 'win32' ? 'Recycle Bin' : 'Trash'}</label><div class="actions"><button class="btn danger" id="doRemove">Remove</button></div>`);
  el.querySelector('#doRemove').onclick = () => attempt(async () => { await api.removeModel(m.path, el.querySelector('#alsoFile').checked); $('dialog').close(); });
}

async function showInfo(path) {
  const el = showDialog(baseName(path), '<p class="muted">Reading the model…</p>');
  try {
    const m = await api.inspectModel(path);
    const c = m.templateCheck;
    const rows = [['File', m.path], ['Size', fmtSize(m.sizeBytes)], ['Architecture', m.architecture], ['Parameters', m.sizeLabel], ['Quality', m.quantization], ['Longest context', m.contextLength?.toLocaleString()],
      ['Vocabulary', m.vocabSize ? `${m.vocabSize.toLocaleString()} tokens` : null], ['Start / end tokens', m.vocabSize ? `${m.bos ?? 'none'} / ${m.eos ?? 'none'}` : null]];
    const issues = c.issues.length ? c.issues.map((i) => `<div class="issue ${i.level}">${esc(i.text)}</div>`).join('') : '<div class="issue ok">The chat template matches this model.</div>';
    el.innerHTML = `<table class="kv">${rows.filter((r) => r[1]).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
      ${m.isAdapter ? '<p class="muted">This is an adapter. Load it in Chat together with the base model it was trained on.</p>' : `<h3>Chat template check</h3>${issues}<details class="more"><summary>Chat template</summary><pre class="code"><code>${esc(m.chatTemplate || '(none)')}</code></pre></details>`}
      <details class="more"><summary>All metadata</summary><div class="table-wrap"><table>${Object.entries(m.metadata).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table></div></details>
      <p><button class="link" id="reveal">Show in folder</button></p>`;
    el.querySelector('#reveal').onclick = () => api.revealModel(path);
  } catch (e) { el.innerHTML = `<div class="issue error">${esc(cleanErr(e))}</div>`; }
}

// ---------- search and download ----------
async function search() {
  const box = $('searchResults');
  box.innerHTML = '<p class="muted">Searching…</p>';
  try {
    const list = await api.hubSearch($('searchText').value, $('searchSort').value);
    box.innerHTML = list.length ? '' : '<p class="muted">Nothing found. Try fewer words.</p>';
    for (const m of list) {
      const d = document.createElement('details');
      d.className = 'result';
      d.innerHTML = `<summary><span class="name">${esc(m.id)}</span><span class="muted">${m.gated ? 'Licence required · ' : ''}${m.downloads.toLocaleString()} downloads · ${m.likes.toLocaleString()} likes</span></summary><div class="files"><p class="muted">Loading files…</p></div>`;
      d.addEventListener('toggle', () => { if (d.open && !d.dataset.done) { d.dataset.done = '1'; showFiles(m.id, d); } });
      box.appendChild(d);
    }
  } catch (e) { box.innerHTML = `<div class="issue error">${esc(cleanErr(e))}</div>`; }
}

async function showFiles(id, d) {
  const box = d.querySelector('.files');
  try {
    const files = await api.hubFiles(id);
    box.innerHTML = files.length ? '' : '<p class="muted">This page has no complete GGUF model to download.</p>';
    for (const f of files) {
      const row = document.createElement('div');
      row.className = 'file';
      const mem = state.info.totalMemBytes;
      const fit = f.size * 1.2 > mem ? '<span class="tag bad">Too big for this computer</span>' : f.size > mem * 0.6 ? '<span class="tag warn">May be slow</span>' : '';
      row.innerHTML = `<span class="name">${esc(f.name)}</span>${f.quant === 'Q4_K_M' ? '<span class="tag good">Usual choice</span>' : ''}${fit}<span class="muted">${fmtSize(f.size)}</span><button class="btn small">Download</button>`;
      row.querySelector('button').onclick = (e) => { e.target.disabled = true; download(() => api.hubDownload(id, f)).finally(() => { e.target.disabled = false; }); };
      box.appendChild(row);
    }
    const p = document.createElement('p');
    p.innerHTML = '<button class="link">Open the model page and licence</button>';
    p.firstChild.onclick = () => api.openExternal(`https://huggingface.co/${id}`);
    box.appendChild(p);
  } catch (e) { delete d.dataset.done; box.innerHTML = `<div class="issue error">${esc(cleanErr(e))}</div>`; }
}

async function download(start) {
  try { toast(`${modelName(await start())} is ready to use.`, 'ok'); } catch (e) {
    const t = cleanErr(e);
    if (/abort/i.test(t)) toast('Download paused. Start it again to continue from where it stopped.'); else toast(t, 'error');
  }
}

const rates = new Map();
function renderDownloads(list) {
  $('dlBadge').hidden = !list.length; $('dlBadge').textContent = list.length;
  $('downloads').innerHTML = list.map((d) => {
    const r = rates.get(d.id) || { t: Date.now(), n: d.received }; rates.set(d.id, r);
    const speed = (d.received - r.n) / Math.max(1, (Date.now() - r.t) / 1000);
    const text = d.state === 'checking' ? 'Checking the file…' : `${fmtSize(d.received)}${d.total ? ` of ${fmtSize(d.total)}` : ''}${speed > 1000 ? ` · ${fmtSize(speed)}/s${d.total ? ` · ${fmtTime((d.total - d.received) / speed)} left` : ''}` : ''}`;
    return `<section class="card dl"><div class="dl-head"><span class="name">${esc(d.name)}</span><span class="muted">${esc(text)}</span><button class="btn small" data-id="${d.id}">Pause</button></div><progress max="${d.total || 1}" value="${d.total ? d.received : 0}"></progress></section>`;
  }).join('');
}
$('downloads').onclick = (e) => { if (e.target.dataset.id) api.hubCancel(e.target.dataset.id); };
$('searchForm').onsubmit = (e) => { e.preventDefault(); search(); };
$('searchSort').onchange = search;
$('urlForm').onsubmit = (e) => { e.preventDefault(); const u = $('urlText').value.trim(); if (u) { $('urlText').value = ''; download(() => api.hubDownloadUrl(u)); } };
$('addModel').onclick = () => attempt(async () => { for (const err of await api.addModels()) toast(err, 'error'); });
api.onHub(renderDownloads);
api.onLibrary((l) => { state.library = l; renderLibrary(); });
pages.models = async () => { state.library = await api.getLibrary(); renderLibrary(); if (!$('searchResults').childElementCount) search(); };
