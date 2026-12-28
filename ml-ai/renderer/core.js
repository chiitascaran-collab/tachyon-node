// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
// Shared state and helpers for every page.
'use strict';
/* exported api, $, esc, state, fmtSize, fmtTime, baseName, toast, cleanErr, attempt, showDialog, goTo, modelName, playable, adapters, pages */
const api = window.tachyon;
const $ = (id) => document.getElementById(id);
const esc = (s) => window.MD.esc(String(s ?? ''));
const state = { info: null, settings: null, library: [], chats: [], chatId: null, train: null };
const pages = {}; // page name → function run each time the page opens

const fmtSize = (b) => (b >= 2 ** 30 ? `${(b / 2 ** 30).toFixed(1)} GB` : b >= 2 ** 20 ? `${Math.round(b / 2 ** 20)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const fmtTime = (s) => (s < 90 ? `${Math.max(1, Math.round(s))} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);
const baseName = (p) => (p || '').split(/[\\/]/).pop();
const modelName = (p) => baseName(p).replace(/\.gguf$/i, '');
const cleanErr = (e) => String(e?.message || e).replace(/^Error invoking remote method '[^']+': (\w*Error: )?/, '');
const playable = () => state.library.filter((m) => !m.adapter && !m.missing);
const adapters = () => state.library.filter((m) => m.adapter && !m.missing);

function toast(text, kind = 'info', ms = 6000) {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = text;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), kind === 'error' ? Math.max(ms, 12000) : ms);
}
// Run an action and show any problem to the user.
async function attempt(fn) { try { return await fn(); } catch (e) { toast(cleanErr(e), 'error'); return undefined; } }

function showDialog(title, html) {
  $('dialogTitle').textContent = title;
  $('dialogBody').innerHTML = html;
  if (!$('dialog').open) $('dialog').showModal();
  return $('dialogBody');
}
$('dialogClose').onclick = () => $('dialog').close();
$('dialog').addEventListener('click', (e) => { if (e.target === $('dialog')) $('dialog').close(); });

function goTo(name) {
  document.querySelectorAll('.nav').forEach((n) => { n.classList.toggle('active', n.dataset.page === name); n.setAttribute('aria-current', n.dataset.page === name ? 'page' : 'false'); });
  document.querySelectorAll('.page').forEach((p) => { p.hidden = p.id !== `page-${name}`; });
  if (pages[name]) attempt(pages[name]);
}
document.querySelectorAll('.nav').forEach((n) => { n.onclick = () => goTo(n.dataset.page); });
document.querySelectorAll('[data-goto]').forEach((n) => { n.onclick = () => goTo(n.dataset.goto); });
// Dropping a file outside a drop zone must not replace the app's window.
for (const t of ['dragover', 'drop']) document.addEventListener(t, (e) => e.preventDefault());
