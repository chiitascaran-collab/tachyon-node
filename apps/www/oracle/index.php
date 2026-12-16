<?php
// SPDX-License-Identifier: GPL-2.0-only — AI Oracle (14.8)
require '/usr/share/tachyon/lib/tachyon.php';
tachyon_require_local();
tachyon_page_head('AI Oracle', 'tachyon-oracle');
?>
<div class="grid" style="grid-template-columns:260px 1fr">
<aside>
  <button id="new" style="width:100%">New conversation</button>
  <div id="chats" style="margin-top:.6rem"></div>
</aside>
<section>
  <div class="card"><div class="row">
    <select id="provider"></select>
    <input id="model" list="modellist" placeholder="Model" size="28"><datalist id="modellist"></datalist>
    <button class="secondary" id="listmodels">List models</button>
    <span id="engine" class="muted"></span></div>
    <div class="row" id="keyrow"><input id="key" type="password" placeholder="API key" size="40"><button class="secondary" id="savekey">Save key</button>
      <a id="keyurl" target="_blank" class="muted">Get a key</a></div></div>
  <div class="chat" id="msgs"></div>
  <form class="row" id="ask"><textarea id="q" rows="3" style="flex:1" placeholder="Ask the Oracle… (Ctrl+Enter sends)"></textarea><button id="send">Send</button></form>
  <details class="card" id="localbox"><summary><b>Local models (GGUF)</b> — run AI on this computer, offline and private</summary>
    <p class="muted" id="ram"></p>
    <table><thead><tr><th>Model</th><th>Size</th><th></th></tr></thead><tbody id="localmodels"></tbody></table>
    <h3>Download a model</h3>
    <div id="suggest"></div>
    <div class="row"><input id="dlurl" size="60" placeholder="https://huggingface.co/<owner>/<repo>/resolve/main/<file>.gguf"><button class="secondary" id="dl">Download</button></div>
    <p class="muted" id="dlstate"></p>
    <p class="muted">Check each model's licence on its Hugging Face page before use. Q4_K_M files are a good balance of size and quality.</p>
  </details>
</section></div>
<script>
const SUGGEST = [
  ['Llama 3.2 1B Instruct · 0.8 GB · any PC', 'https://huggingface.co/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/main/Llama-3.2-1B-Instruct-Q4_K_M.gguf', 4],
  ['Llama 3.2 3B Instruct · 2.0 GB · 8 GB RAM', 'https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF/resolve/main/Llama-3.2-3B-Instruct-Q4_K_M.gguf', 8],
  ['Gemma 3 4B Instruct · 2.5 GB · 8 GB RAM', 'https://huggingface.co/bartowski/google_gemma-3-4b-it-GGUF/resolve/main/google_gemma-3-4b-it-Q4_K_M.gguf', 8],
  ['Qwen3 8B · 5.0 GB · 16 GB RAM', 'https://huggingface.co/bartowski/Qwen_Qwen3-8B-GGUF/resolve/main/Qwen_Qwen3-8B-Q4_K_M.gguf', 16],
];
let S, chat = 0, busy = false;
const gb = b => (b / 1073741824).toFixed(1) + ' GB';
function addMsg(role, text) { const d = document.createElement('div'); d.className = 'msg ' + role; d.textContent = text; T.$('#msgs').append(d); d.scrollIntoView(); return d; }
function prov() { return S.providers.find(p => p.id === T.$('#provider').value); }
function showProvider() {
  const p = prov(); T.$('#keyrow').style.display = p.id === 'local' ? 'none' : '';
  T.$('#key').placeholder = p.has_key ? 'Key saved (type a new one to replace it, or leave empty and Save to remove)' : 'API key for ' + p.label;
  T.$('#keyurl').href = p.key_url;
  if (p.id === 'local') T.$('#model').value = 'local'; else if (!T.$('#model').value || T.$('#model').value === 'local') T.$('#model').value = p.default_model;
  T.$('#localbox').open = p.id === 'local';
}
async function refresh(keepProvider = true) {
  const cur = T.$('#provider').value; S = await T.api('api.php?action=status');
  T.$('#provider').innerHTML = S.providers.map(p => `<option value="${p.id}">${T.esc(p.label)}${p.has_key ? '' : ' (no key)'}</option>`).join('');
  if (keepProvider && cur) T.$('#provider').value = cur;
  T.$('#chats').innerHTML = S.chats.map(c => `<div class="row"><a href="#" data-chat="${c.id}" style="flex:1">${T.esc(c.title)}</a><button class="secondary" data-delchat="${c.id}">✕</button></div>`).join('');
  const L = S.local;
  T.$('#engine').textContent = 'Local engine: ' + L.engine + (L.current ? ' (' + L.current + ')' : '');
  T.$('#ram').textContent = `This computer has ${L.ram_gb} GB of memory. A model needs about its file size in free memory, plus 1–2 GB.`;
  T.$('#localmodels').innerHTML = L.models.map(m => `<tr><td>${T.esc(m.file)}${m.file === L.current ? ' <b class="good">in use</b>' : ''}</td><td>${gb(m.size)}</td>
    <td><button class="secondary" data-use="${T.esc(m.file)}">Use</button> <button class="secondary" data-delmodel="${T.esc(m.file)}">Delete</button></td></tr>`).join('') || '<tr><td colspan="3" class="muted">No models yet.</td></tr>';
  T.$('#suggest').innerHTML = SUGGEST.map(([n, u, ram]) => `<div class="row"><button class="secondary" data-dlurl="${u}">Download</button>
    <span class="${ram > L.ram_gb ? 'muted' : ''}">${n}${ram > L.ram_gb ? ' (too big for this PC)' : ''}</span></div>`).join('');
  const d = L.download; T.$('#dlstate').textContent = d ? `${d.file}: ${d.state}${d.total ? ' ' + Math.round(100 * d.bytes / d.total) + '%' : ''} ${d.message}` : '';
  if (d && d.state === 'downloading') setTimeout(refresh, 3000);
  showProvider();
}
async function openChat(id) { chat = +id; T.$('#msgs').innerHTML = ''; const d = await T.api('api.php?action=chat&id=' + id);
  d.messages.forEach(m => addMsg(m.role, m.content)); const c = S.chats.find(c => c.id == id);
  if (c) { T.$('#provider').value = c.provider; showProvider(); T.$('#model').value = c.model; } }
T.$('#ask').onsubmit = async e => { e.preventDefault(); if (busy) return; const q = T.$('#q').value.trim(); if (!q) return;
  busy = true; T.$('#send').disabled = true; addMsg('user', q); T.$('#q').value = ''; const wait = addMsg('assistant', 'Thinking…');
  try { const r = await T.api('api.php', { action: 'send', provider: T.$('#provider').value, model: T.$('#model').value, chat_id: chat, message: q });
        wait.textContent = r.reply; if (!chat) { chat = r.chat_id; refresh(); } }
  catch (err) { wait.textContent = '⚠ ' + err.message; wait.classList.add('bad'); }
  busy = false; T.$('#send').disabled = false; };
T.$('#q').onkeydown = e => { if (e.key === 'Enter' && e.ctrlKey) T.$('#ask').requestSubmit(); };
T.$('#new').onclick = () => { chat = 0; T.$('#msgs').innerHTML = ''; };
T.$('#provider').onchange = () => { T.$('#model').value = ''; showProvider(); };
T.$('#listmodels').onclick = async () => { try { const d = await T.api('api.php?action=models&provider=' + T.$('#provider').value);
  T.$('#modellist').innerHTML = d.models.map(m => `<option value="${T.esc(m)}">`).join(''); T.$('#model').focus(); } catch (e) { alert(e.message); } };
T.$('#savekey').onclick = async () => { await T.api('api.php', { action: 'save_key', provider: T.$('#provider').value, key: T.$('#key').value }); T.$('#key').value = ''; refresh(); };
T.$('#dl').onclick = async () => { try { await T.api('api.php', { action: 'download', url: T.$('#dlurl').value.trim() }); setTimeout(refresh, 1500); } catch (e) { alert(e.message); } };
document.body.addEventListener('click', async e => {
  const t = e.target, D = t.dataset;
  if (D.chat) { e.preventDefault(); openChat(D.chat); }
  if (D.delchat && confirm('Delete this conversation?')) { await T.api('api.php', { action: 'delete_chat', id: D.delchat }); if (chat == D.delchat) T.$('#new').click(); refresh(); }
  if (D.use) { await T.api('api.php', { action: 'use_model', file: D.use }); T.$('#engine').textContent = 'Local engine: loading ' + D.use; setTimeout(refresh, 4000); }
  if (D.delmodel && confirm('Delete ' + D.delmodel + '?')) { try { await T.api('api.php', { action: 'delete_model', file: D.delmodel }); refresh(); } catch (err) { alert(err.message); } }
  if (D.dlurl) { T.$('#dlurl').value = D.dlurl; T.$('#dl').click(); }
});
refresh(false);
</script>
<?php tachyon_page_foot();
