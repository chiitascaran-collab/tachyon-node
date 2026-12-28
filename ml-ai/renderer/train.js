// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
// Train page: setup, data files, options, live progress and earlier runs.
'use strict';
/* exported refreshBaseList */
/* global api, $, esc, state, pages, fmtTime, baseName, modelName, playable, toast, cleanErr, attempt, showDialog, goTo, lossChart, chat */
const SUGGESTED = [ // name, billions of parameters, note
  ['HuggingFaceTB/SmolLM2-135M-Instruct', 0.135, 'Very small. Good for trying things out; trains on any computer.'],
  ['HuggingFaceTB/SmolLM2-360M-Instruct', 0.36, 'Small. Trains on a processor in reasonable time.'],
  ['Qwen/Qwen2.5-0.5B-Instruct', 0.5, 'Small, and knows several languages.'],
  ['Qwen/Qwen3-0.6B', 0.75, 'Small reasoning model.'],
  ['unsloth/Llama-3.2-1B-Instruct', 1.24, 'Good balance for most graphics cards. Llama 3.2 licence.'],
  ['Qwen/Qwen3-1.7B', 2.0, 'Reasoning model for graphics cards.'],
  ['unsloth/Llama-3.2-3B-Instruct', 3.2, 'Stronger replies. Llama 3.2 licence.'],
  ['Qwen/Qwen3-4B', 4.0, 'Strong reasoning model.'],
];
const files = { train: [], eval: [] };
const PARAMS = { pEpochs: 'epochs', pQuant: 'quant', pMethod: 'method', pLr: 'learningRate', pBatch: 'batchSize', pAccum: 'gradAccum', pLen: 'maxLength', pMax: 'maxSteps', pEvalEvery: 'evalEvery', pSplit: 'evalSplit',
  pRank: 'loraRank', pAlpha: 'loraAlpha', pDrop: 'loraDropout', pDecay: 'weightDecay', pSeed: 'seed', pDevice: 'device', pBest: 'keepBest', pAdapter: 'saveAdapter', pCheckpoint: 'checkpointing', pAll: 'trainOnAll' };
let run = null; // the run on screen
let setupMessage = null;
let dataOk = false;

$('tList').innerHTML = SUGGESTED.map(([id]) => `<option value="${id}">${esc(id.split('/')[1])}</option>`).join('');

function refreshBaseList() {
  const keep = $('tGguf').value;
  const list = playable();
  $('tGguf').innerHTML = list.map((m) => `<option value="${esc(m.path)}">${esc(modelName(m.path))}</option>`).join('') || '<option value="">No GGUF models yet</option>';
  if (list.some((m) => m.path === keep)) $('tGguf').value = keep;
}
function showKind() {
  const k = $('tKind').value;
  document.querySelectorAll('[data-kind]').forEach((n) => { n.hidden = n.dataset.kind !== k; });
  const [, size, note] = SUGGESTED.find(([id]) => id === $('tList').value);
  $('tListHint').textContent = `${note} Roughly ${Math.ceil(size * 2 + 1.5)} GB of graphics memory, or ${Math.ceil(size * 4 + 2)} GB of ordinary memory.`;
  if (k === 'gguf') $('pMethod').value = 'lora';
  $('pMethod').disabled = k === 'gguf';
}
$('tKind').onchange = showKind; $('tList').onchange = showKind;
$('tFolderPick').onclick = async () => { const [p] = await api.pick({ title: 'Choose a model folder', folder: true }); if (p) $('tFolder').value = p; };
$('pMethod').onchange = () => { const full = $('pMethod').value === 'full'; const v = +$('pLr').value; if (full && v === 0.0002) $('pLr').value = 0.00002; if (!full && v === 0.00002) $('pLr').value = 0.0002; };

// ---------- setup ----------
function renderSetup() {
  const s = state.train; const card = $('setupCard');
  const show = !s.ok || !s.installed || s.outdated || s.busy === 'setup';
  card.hidden = !show;
  $('startTrain').disabled = !s.ok || !s.installed || s.outdated || !!s.busy;
  const hw = s.hardware;
  $('startNote').textContent = s.busy === 'train' ? 'A run is in progress.' : !s.ok ? '' : !s.installed || s.outdated ? 'Set up training first (top of this page).'
    : hw ? `Training runs on ${hw.device === 'cpu' ? 'the processor, which is slow for larger models' : `${hw.name}${hw.memoryGB ? ` (${hw.memoryGB} GB)` : ''}`}.` : '';
  $('pMethod').querySelector('[value="qlora"]').disabled = !!hw && !hw.bnb;
  if (!show) return;
  if (!s.ok) card.innerHTML = `<h2>Training isn't available on this computer</h2><p>${esc(s.reason)}</p>`;
  else if (s.busy === 'setup') {
    card.innerHTML = `<h2>Setting up training</h2><p>${esc(setupMessage || 'Working…')}</p><progress></progress><div class="actions"><button class="btn" type="button">Cancel</button></div>`;
    card.querySelector('button').onclick = () => api.trainCancel();
  } else {
    card.innerHTML = `<h2>${s.outdated ? 'Update the training tools' : 'Set up training'}</h2><p>Training needs extra tools (Python and PyTorch). This is a one-time download of about 1 to 6 GB, depending on your graphics card. They stay inside this app's folder, and you can remove them in Settings.</p><div class="actions"><button class="btn primary" type="button">${s.outdated ? 'Update' : 'Set up training'}</button></div>`;
    card.querySelector('button').onclick = async () => {
      state.train.busy = 'setup'; setupMessage = null; renderSetup();
      try { await api.trainSetup(); toast('Training is ready.', 'ok'); } catch (e) { toast(cleanErr(e), 'error'); }
      await refresh();
    };
  }
}
async function refresh() {
  state.train = await api.trainStatus();
  if (state.train.run) run = state.train.run;
  $('trainBadge').hidden = !state.train.busy; $('trainBadge').textContent = '…';
  renderSetup(); renderRun(); renderHistory();
}

// ---------- data ----------
function renderFiles() {
  for (const k of ['train', 'eval']) {
    const ul = $(`${k}Files`);
    ul.innerHTML = files[k].map((p, i) => `<li><span title="${esc(p)}">${esc(baseName(p))}</span><button type="button" class="icon-btn" data-i="${i}" aria-label="Remove file">×</button></li>`).join('');
    ul.querySelectorAll('button').forEach((b) => { b.onclick = () => { files[k].splice(+b.dataset.i, 1); renderFiles(); }; });
  }
  checkData();
}
let checkId = 0;
async function checkData() {
  const box = $('dataReport'); const id = ++checkId;
  dataOk = false;
  if (!files.train.length) { box.innerHTML = files.eval.length ? '<div class="issue warn">Add at least one training file too.</div>' : ''; return; }
  box.innerHTML = '<p class="muted">Checking the files…</p>';
  try {
    const r = await api.trainInspect(files.train, files.eval);
    if (id !== checkId) return;
    const line = (name, s) => `<p><strong>${name}:</strong> ${s.rows.toLocaleString()} ${s.rows === 1 ? 'example' : 'examples'} (${Object.keys(s.formats).map(esc).join(', ') || 'none recognised'})${s.duplicates ? `, ${s.duplicates.toLocaleString()} repeated` : ''}</p>`;
    const bad = (s) => (s?.skipped ? `<div class="issue warn">${s.skipped.toLocaleString()} skipped:<br>${s.problems.map(esc).join('<br>')}</div>` : '');
    const p = r.train.preview[0];
    const sample = !p ? '' : p.text ? `<p>${esc(p.text)}</p>` : p.messages.map((m) => `<p><strong>${esc(m.role)}:</strong> ${esc(m.content.slice(0, 400))}</p>`).join('');
    dataOk = r.train.rows > 0 && (!r.eval || r.eval.rows > 0);
    box.innerHTML = line('Training', r.train) + bad(r.train) + (r.eval ? line('Evaluation', r.eval) + bad(r.eval) : '')
      + (!r.train.rows ? '<div class="issue error">No usable training examples were found.</div>' : r.train.rows < 20 ? '<div class="issue warn">This is very little data. Aim for at least 50 to 100 varied examples.</div>' : '')
      + (r.overlap ? `<div class="issue warn">${r.overlap.toLocaleString()} evaluation ${r.overlap === 1 ? 'example is' : 'examples are'} also in the training files, so the evaluation will look better than it is.</div>` : '')
      + (sample ? `<details class="more"><summary>First example</summary>${sample}</details>` : '');
  } catch (e) { if (id === checkId) box.innerHTML = `<div class="issue error">${esc(cleanErr(e))}</div>`; }
}
function addFiles(k, list) {
  const okType = (p) => state.info.dataExtensions.includes(p.split('.').pop().toLowerCase());
  const bad = list.filter((p) => !okType(p));
  if (bad.length) toast(`Not a supported data file: ${bad.map(baseName).join(', ')}`, 'error');
  for (const p of list.filter(okType)) if (!files[k].includes(p)) files[k].push(p);
  renderFiles();
}
for (const [k, drop, pick] of [['train', 'dropTrain', 'pickTrain'], ['eval', 'dropEval', 'pickEval']]) {
  const box = $(drop);
  $(pick).onclick = async () => addFiles(k, await api.pick({ title: k === 'train' ? 'Choose training files' : 'Choose evaluation files', multi: true, filters: [{ name: 'Data files', extensions: state.info.dataExtensions }] }));
  box.ondragover = () => box.classList.add('over');
  box.ondragleave = () => box.classList.remove('over');
  box.ondrop = (e) => { box.classList.remove('over'); addFiles(k, [...e.dataTransfer.files].map(api.pathOf).filter(Boolean)); };
}
$('formatHelp').onclick = () => showDialog('Data file examples', `
  <h3>Chats (.jsonl, one per line)</h3><pre class="code"><code>{"messages": [{"role": "user", "content": "Hi"}, {"role": "assistant", "content": "Hello!"}]}</code></pre>
  <h3>Questions and answers (.jsonl or .csv)</h3><pre class="code"><code>{"prompt": "What is a node?", "response": "A station in the network."}</code></pre><pre class="code"><code>question,answer
"What is a node?","A station in the network."</code></pre>
  <h3>Instructions</h3><pre class="code"><code>{"instruction": "Summarise this", "input": "Long text…", "output": "Short text"}</code></pre>
  <h3>Plain text (.txt, .md, or a "text" field)</h3><p>The model learns to continue the text. Good for style and background, less so for answering questions.</p>`);

// ---------- run ----------
function renderRun() {
  const card = $('runCard');
  card.hidden = !run;
  if (!run) return;
  const live = run.state === 'running'; const r = run.result;
  if (card.dataset.run !== run.id + run.state) {
    card.dataset.run = run.id + run.state;
    card.innerHTML = `<div class="page-head"><h2>${esc(run.name)}</h2><span class="muted" id="rState"></span></div><progress id="rBar" max="1"></progress><div class="stats" id="rStats"></div><div id="rNote"></div><div id="rChart"></div>
      <div class="actions">${live ? '<button class="btn" id="rFinish" type="button">Finish now and save</button><button class="btn danger" id="rCancel" type="button">Cancel</button>' : `${r ? '<button class="btn primary" id="rChat" type="button">Chat with it</button><button class="btn" id="rShow" type="button">Show in folder</button>' : ''}<button class="btn" id="rClose" type="button">Close</button>`}</div>`;
    const on = (id, fn) => { if ($(id)) $(id).onclick = fn; };
    on('rFinish', async () => { run.finishing = true; $('rFinish').disabled = true; await api.trainFinish(); toast('Finishing the current step, then saving.'); });
    on('rCancel', async () => { if (await api.confirm({ message: 'Cancel this training run?', detail: 'The model is not saved. Use "Finish now and save" to keep what it has learned so far.', action: 'Cancel training' })) api.trainCancel(); });
    on('rChat', () => { goTo('chat'); $('modelA').value = r.model; chat.load('a'); });
    on('rShow', () => api.revealModel(r.model));
    on('rClose', () => { run = null; renderRun(); });
  }
  $('rState').textContent = live ? run.message + (run.stage === 'train' && run.eta > 0 ? `, about ${fmtTime(run.eta)} left` : '') : run.message;
  const bar = $('rBar'); bar.hidden = !live;
  if (live && run.stage === 'train' && run.total) bar.value = run.step / run.total; else bar.removeAttribute('value');
  if ($('rFinish')) $('rFinish').disabled = run.stage !== 'train' || !!run.finishing;
  const last = run.evals.at(-1); const first = run.evals[0];
  const stat = (l, v) => (v === undefined || v === null || v === '' ? '' : `<div><span>${l}</span><strong>${esc(v)}</strong></div>`);
  $('rStats').innerHTML = stat('Step', run.step ? `${run.step} of ${run.total}` : null) + stat('Training loss', run.steps.at(-1)?.[1].toFixed(3)) + stat('Evaluation loss', last ? `${last[1].toFixed(3)}${first !== last ? ` (from ${first[1].toFixed(3)})` : ''}` : null)
    + stat('Examples', run.data ? `${run.data.train.toLocaleString()} + ${run.data.eval.toLocaleString()} evaluation` : null) + stat('Running on', run.hardware ? (run.hardware.device === 'cpu' ? 'Processor' : run.hardware.name) : null) + stat('Time', run.finished ? fmtTime((run.finished - run.started) / 1000) : null);
  const notes = [];
  if (run.error) notes.push(`<div class="issue error">${esc(run.error).replace(/\n/g, '<br>')}</div>`);
  if (r) notes.push(`<div class="issue ok">Saved as ${esc(baseName(r.model))}${r.adapter ? `, with the adapter ${esc(baseName(r.adapter))}` : ''}.${r.bestStep ? ` Best evaluation result at step ${esc(r.bestStep)}.` : ''}</div>`);
  if (r && first && r.bestEval >= first[1] * 0.98) notes.push('<div class="issue warn">The evaluation loss hardly improved, so the model may not have learned much that carries over. More varied data usually helps most.</div>');
  if (run.data?.cut) notes.push(`<div class="issue warn">${run.data.cut} examples were longer than the maximum length and were cut off.</div>`);
  if (run.data?.dropped) notes.push(`<div class="issue warn">${run.data.dropped} examples were left out because nothing remained to learn from after cutting them.</div>`);
  $('rNote').innerHTML = notes.join('');
  if (!$('page-train').hidden && !$('rChart').querySelector('details[open]')) { if (run.steps.length || run.evals.length) lossChart($('rChart'), run.steps, run.evals); }
}
let queued = false;
function queueRun() { if (queued) return; queued = true; setTimeout(() => { queued = false; renderRun(); }, 250); }
api.onTrain((e) => {
  if (e.type === 'setup') { setupMessage = e.message; if (state.train) { state.train.busy = 'setup'; renderSetup(); } return; }
  if (e.type === 'start') { run = e.run; refresh(); return; }
  if (e.type === 'end') { run = e.run; refresh(); return; }
  if (!run) return;
  if (e.type === 'step') { run.steps.push([e.step, e.loss]); Object.assign(run, { step: e.step, total: e.total, eta: e.eta }); } else if (e.type === 'eval') run.evals.push([e.step, e.loss]);
  else if (e.type === 'stage') { run.stage = e.stage; run.message = e.message; } else if (e.type === 'error') run.error = e.message; else if (e.type !== 'done') run[e.type] = e;
  queueRun();
});
window.addEventListener('resize', queueRun);

async function renderHistory() {
  const list = await api.trainHistory();
  $('historyCard').hidden = !list.length;
  const body = $('historyList'); body.innerHTML = '';
  for (const h of list) {
    const tr = document.createElement('tr');
    const best = h.result?.bestEval;
    tr.innerHTML = `<td class="name">${esc(h.name)}</td><td>${esc(new Date(h.started).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))}</td><td>${{ done: 'Finished', failed: 'Failed', cancelled: 'Cancelled' }[h.state] || ''}${best !== null && best !== undefined ? `, evaluation loss ${best.toFixed(3)}` : ''}</td><td class="acts"><button class="btn small" data-a="open">Open</button><button class="btn small" data-a="del">Delete</button></td>`;
    tr.onclick = (e) => {
      if (e.target.dataset.a === 'open') { if (state.train.busy === 'train') { toast('Wait for the current run to finish.'); return; } run = h; renderRun(); $('page-train').scrollTop = 0; }
      if (e.target.dataset.a === 'del') attempt(async () => { await api.trainDeleteRun(h.id); if (run?.id === h.id) { run = null; renderRun(); } renderHistory(); });
    };
    body.appendChild(tr);
  }
}

$('trainForm').onsubmit = async (e) => {
  e.preventDefault();
  if ($('startTrain').disabled) return;
  const k = $('tKind').value;
  const base = { kind: k === 'list' ? 'hub' : k, value: { list: $('tList').value, hub: $('tHub').value.trim().replace(/^https:\/\/huggingface\.co\//, '').replace(/\/$/, ''), gguf: $('tGguf').value, folder: $('tFolder').value }[k] };
  if (!base.value) { toast('Choose a base model.', 'error'); return; }
  if (!files.train.length || !dataOk) { toast('Add training files with usable examples first.', 'error'); return; }
  const params = {};
  for (const [id, key] of Object.entries(PARAMS)) params[key] = $(id).type === 'checkbox' ? $(id).checked : $(id).value;
  const job = { name: $('tName').value.trim() || `${baseName(base.value).replace(/\.gguf$/i, '')}-trained`, base, params, trainFiles: files.train, evalFiles: files.eval, systemPrompt: $('pSystem').value, template: $('pTemplate').value };
  $('page-train').scrollTop = 0;
  try {
    const r = await api.trainStart(job);
    if (r.state === 'done') toast(`${r.name} is trained and ready to use.`, 'ok', 12000);
  } catch (err) { toast(cleanErr(err), 'error'); }
  refresh();
};
$('trainLogBtn').onclick = async () => { const el = showDialog('Training log', '<pre class="log"></pre>'); const pre = el.firstChild; pre.textContent = await api.trainLog() || 'Nothing yet.'; pre.scrollTop = pre.scrollHeight; };
api.onTrainLog((l) => { const pre = $('dialogBody').querySelector('.log'); if ($('dialog').open && pre && $('dialogTitle').textContent === 'Training log') { pre.textContent += `\n${l}`; pre.scrollTop = pre.scrollHeight; } });

let filled = false;
pages.train = async () => {
  await refresh();
  if (!filled) {
    filled = true;
    for (const [id, key] of Object.entries(PARAMS)) { if ($(id).type === 'checkbox') $(id).checked = state.train.defaults[key]; else $(id).value = state.train.defaults[key]; }
    $('pTemplate').innerHTML = state.info.templateOptions.filter((o) => o.id !== 'file').map((o) => `<option value="${o.id}">${esc(o.id === 'auto' ? 'Auto' : o.label)}</option>`).join('');
    showKind();
  }
};
