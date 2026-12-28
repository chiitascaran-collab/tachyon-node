// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
// Chat page: loading one or two models, conversations and streaming replies.
'use strict';
/* global api, $, esc, state, pages, playable, adapters, modelName, toast, cleanErr, attempt, goTo */
const chat = (() => {
  const slots = { a: { state: 'stopped' }, b: { state: 'stopped' } };
  let busy = null; // AbortController while replies are being written
  const el = (slot, name) => $(name + slot.toUpperCase());
  const current = () => state.chats.find((c) => c.id === state.chatId) || null;
  const comparing = () => $('compare').checked;
  const active = () => (comparing() ? ['a', 'b'] : ['a']).filter((s) => slots[s].state === 'ready');

  function renderPickers() {
    for (const slot of ['a', 'b']) {
      const pick = el(slot, 'model'); const ad = el(slot, 'adapter');
      const keep = pick.value; const keepAd = ad.value;
      pick.innerHTML = playable().map((m) => `<option value="${esc(m.path)}">${esc(modelName(m.path))}</option>`).join('') || '<option value="">No models yet</option>';
      ad.innerHTML = `<option value="">No adapter</option>${adapters().map((m) => `<option value="${esc(m.path)}">${esc(modelName(m.path))}</option>`).join('')}`;
      if (playable().some((m) => m.path === keep)) pick.value = keep;
      if (adapters().some((m) => m.path === keepAd)) ad.value = keepAd;
      ad.hidden = !adapters().length;
    }
    renderStatus();
  }

  function renderStatus() {
    for (const slot of ['a', 'b']) {
      const s = slots[slot];
      const same = s.model === el(slot, 'model').value && (s.adapter || '') === el(slot, 'adapter').value;
      el(slot, 'dot').className = `dot ${s.state}`;
      el(slot, 'dot').title = { stopped: 'Not loaded', loading: 'Loading', ready: 'Ready' }[s.state];
      const b = el(slot, 'load');
      b.textContent = s.state === 'loading' ? 'Cancel' : s.state === 'ready' && same ? 'Unload' : 'Load';
      b.classList.toggle('primary', b.textContent === 'Load');
      b.disabled = !!busy || (b.textContent === 'Load' && !el(slot, 'model').value);
    }
    const ready = active().length > 0;
    $('input').disabled = !ready;
    $('input').placeholder = ready ? 'Write a message…' : slots.a.state === 'loading' ? 'Loading the model…' : 'Load a model to start chatting';
    $('send').disabled = !ready || !!busy; $('send').hidden = !!busy; $('stopGen').hidden = !busy;
    $('regenerate').disabled = !ready || !!busy || !current()?.messages.some((m) => m.role === 'assistant');
    $('exportChat').disabled = !current();
  }

  async function load(slot) {
    const s = slots[slot];
    if (s.state === 'loading' || (s.state === 'ready' && el(slot, 'load').textContent === 'Unload')) { s.cancelled = true; await attempt(() => api.stopServer(slot)); return; }
    const model = el(slot, 'model').value; const adapter = el(slot, 'adapter').value;
    if (!model) return;
    slots[slot] = { state: 'loading', model, adapter };
    const mine = slots[slot];
    renderStatus();
    try {
      const r = await api.startServer(slot, model, adapter || null);
      if (slots[slot] === mine) { Object.assign(mine, { state: 'ready', port: r.port, stop: r.stop }); if (slot === 'a') $('input').focus(); }
    } catch (e) {
      if (slots[slot] === mine) { mine.state = 'stopped'; if (!mine.cancelled) toast(cleanErr(e), 'error'); }
    }
    renderStatus(); if (slots[slot] === mine && mine.state === 'ready') $('input').focus();
  }

  // ---------- conversations ----------
  let timer = null;
  const persist = () => { clearTimeout(timer); timer = setTimeout(() => api.saveChats(state.chats), 300); };
  function renderChats() {
    const list = $('chatList');
    list.innerHTML = '';
    for (const c of [...state.chats].sort((a, b) => b.updated - a.updated)) {
      const li = document.createElement('li');
      li.className = c.id === state.chatId ? 'active' : '';
      li.innerHTML = `<button class="chat-title">${esc(c.title)}</button><button class="icon-btn" aria-label="Delete conversation" title="Delete">×</button>`;
      const [open, del] = li.children;
      open.onclick = () => { if (busy) return; state.chatId = c.id; renderChats(); render(); goTo('chat'); };
      del.onclick = async () => {
        if (busy || !await api.confirm({ message: 'Delete this conversation?', detail: c.title, action: 'Delete' })) return;
        state.chats = state.chats.filter((x) => x !== c);
        if (state.chatId === c.id) state.chatId = null;
        persist(); renderChats(); render();
      };
      list.appendChild(li);
    }
  }

  const reply = (r) => `<div class="reply"><div class="who"><span>${esc(r.model || 'Assistant')}</span><span class="meta">${esc(r.meta || '')}</span><button class="link copy">Copy</button></div><div class="body">${r.content ? window.MD.renderReply(r.content.trimStart()) : '<span class="typing" aria-label="Writing"><i></i><i></i><i></i></span>'}${r.error ? `<div class="issue error">${esc(r.error)}</div>` : ''}</div></div>`;
  function messageEl(m) {
    const div = document.createElement('div');
    div.className = `msg ${m.role}${m.alt ? ' pair' : ''}`;
    div.innerHTML = m.role === 'user' ? `<div class="body"><p>${esc(m.content).replace(/\n/g, '<br>')}</p></div>` : reply(m) + (m.alt ? reply(m.alt) : '');
    div.querySelectorAll('.copy').forEach((b, i) => { b.onclick = () => { navigator.clipboard.writeText((i ? m.alt : m).content.trim()); toast('Copied.', 'ok', 1500); }; });
    return div;
  }
  function render() {
    const box = $('messages'); const c = current();
    box.querySelectorAll('.msg').forEach((n) => n.remove());
    $('welcome').hidden = !!c?.messages.length;
    c?.messages.forEach((m) => box.appendChild(messageEl(m)));
    box.scrollTop = box.scrollHeight;
    renderStatus();
  }

  // ---------- replies ----------
  async function stream(slot, history, out, signal, paint) {
    const s = state.settings; const t0 = performance.now(); let n = 0; let why = '';
    out.model = modelName(slots[slot].model) + (slots[slot].adapter ? ` + ${modelName(slots[slot].adapter)}` : '');
    try {
      const messages = s.systemPrompt.trim() ? [{ role: 'system', content: s.systemPrompt.trim() }, ...history] : history;
      const res = await fetch(`http://127.0.0.1:${slots[slot].port}/v1/chat/completions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
        body: JSON.stringify({ messages, stream: true, reasoning_format: 'none', temperature: +s.temperature, top_p: +s.topP, top_k: +s.topK, min_p: +s.minP, repeat_penalty: +s.repeatPenalty, max_tokens: +s.maxTokens, stop: slots[slot].stop?.length ? slots[slot].stop : undefined }),
      });
      if (!res.ok) { const j = await res.json().catch(() => null); throw new Error(j?.error?.message || `The engine returned ${res.status}.`); }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (buf + value).split('\n'); buf = lines.pop();
        for (const l of lines) {
          if (!l.startsWith('data: ') || l.includes('[DONE]')) continue;
          const j = JSON.parse(l.slice(6));
          if (j.error) throw new Error(j.error.message || 'The engine reported an error.');
          const ch = j.choices?.[0];
          if (ch?.delta?.content) { out.content += ch.delta.content; n++; }
          if (ch?.finish_reason) why = ch.finish_reason;
          if (j.timings?.predicted_n) n = j.timings.predicted_n;
        }
        paint();
      }
    } catch (e) { if (e.name === 'AbortError') why = 'stopped'; else out.error = cleanErr(e); }
    const secs = Math.max((performance.now() - t0) / 1000, 0.01);
    out.meta = `${n} tokens, ${(n / secs).toFixed(1)} per second${why === 'length' ? ', reached the longest reply' : why === 'stopped' ? ', stopped' : ''}`;
    if (!out.content && !out.error) out.content = '_(no reply)_';
  }

  async function generate(c) {
    const use = active();
    if (!use.length) return;
    const base = c.messages.slice();
    const msg = { role: 'assistant', content: '' };
    if (use.length === 2) msg.alt = { content: '' };
    c.messages.push(msg);
    busy = new AbortController();
    render();
    const box = $('messages'); let node = box.lastElementChild; let queued = false;
    const paint = () => {
      if (queued) return; queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (!node.isConnected) return;
        const bottom = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
        const next = messageEl(msg); node.replaceWith(next); node = next;
        if (bottom) box.scrollTop = box.scrollHeight;
      });
    };
    // Each model continues from its own earlier replies.
    const history = (slot) => base.map((m) => ({ role: m.role, content: (slot === 'b' && m.alt ? m.alt : m).content.trim() || '…' }));
    // One after the other, so two models don't compete for the same processor or graphics card.
    for (const [i, slot] of use.entries()) await stream(slot, history(slot), i ? msg.alt : msg, busy.signal, paint);
    busy = null; c.updated = Date.now();
    persist(); render(); renderChats();
    $('input').focus();
  }

  function send(text) {
    if (!text.trim() || busy || !active().length) return;
    let c = current();
    if (!c) { c = { id: crypto.randomUUID(), title: text.trim().slice(0, 60), messages: [], updated: Date.now() }; state.chats.push(c); state.chatId = c.id; renderChats(); }
    c.messages.push({ role: 'user', content: text });
    $('input').value = ''; grow();
    generate(c);
  }
  const grow = () => { const t = $('input'); t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight, 240)}px`; };

  $('composer').onsubmit = (e) => { e.preventDefault(); send($('input').value); };
  $('input').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send($('input').value); } };
  $('input').oninput = grow;
  $('stopGen').onclick = () => busy?.abort();
  $('regenerate').onclick = () => { const c = current(); if (!c || busy) return; while (c.messages.at(-1)?.role === 'assistant') c.messages.pop(); generate(c); };
  $('newChat').onclick = () => { if (busy) return; state.chatId = null; renderChats(); render(); goTo('chat'); $('input').focus(); };
  $('exportChat').onclick = () => attempt(async () => {
    const c = current(); if (!c) return;
    const md = [`# ${c.title}`, ''];
    for (const m of c.messages) { md.push(`## ${m.role === 'user' ? 'You' : m.model || 'Assistant'}`, '', m.content.trim(), ''); if (m.alt) md.push(`## ${m.alt.model}`, '', m.alt.content.trim(), ''); }
    const p = await api.exportChat({ title: c.title, markdown: md.join('\n') });
    if (p) toast(`Saved to ${p}`, 'ok');
  });
  for (const slot of ['a', 'b']) { el(slot, 'load').onclick = () => load(slot); el(slot, 'model').onchange = renderStatus; el(slot, 'adapter').onchange = renderStatus; }
  $('compare').onchange = () => { $('slotB').hidden = !comparing(); if (!comparing() && slots.b.state !== 'stopped') { slots.b.cancelled = true; api.stopServer('b'); } renderStatus(); };
  api.onServerState((s) => { if (s.state === 'stopped') { if (slots[s.slot].state === 'ready') slots[s.slot].state = 'stopped'; renderStatus(); } });
  api.onNotice((n) => toast(n, 'warn', 10000));
  pages.chat = () => { renderPickers(); };
  return { load, renderPickers, renderChats, render };
})();
