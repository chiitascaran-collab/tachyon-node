// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
// Reads training and evaluation files in the usual formats and rewrites them as one simple
// JSONL form: {"messages":[{role,content}…]} for chats or {"text":"…"} for plain text.
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const EXTENSIONS = ['jsonl', 'ndjson', 'json', 'csv', 'tsv', 'txt', 'md'];
const ROLES = { system: 'system', developer: 'system', user: 'user', human: 'user', prompter: 'user', assistant: 'assistant', gpt: 'assistant', bot: 'assistant', model: 'assistant' };
const PAIRS = [['prompt', 'completion'], ['prompt', 'response'], ['question', 'answer'], ['input', 'output'], ['user', 'assistant'], ['instruction', 'output'], ['instruction', 'response']];
const MAX_WHOLE_FILE = 400 * 2 ** 20;

const textOf = (c) => {
  if (typeof c === 'string') return c;
  if (typeof c === 'number' || typeof c === 'boolean') return String(c);
  if (Array.isArray(c)) return c.map((p) => (typeof p === 'string' ? p : p && p.type === 'text' ? p.text : '')).join('');
  return '';
};

// One row in any supported shape → { format, row } or { error }.
function normalizeRow(r) {
  if (typeof r === 'string') return r.trim() ? { format: 'text', row: { text: r } } : { error: 'empty text' };
  if (!r || typeof r !== 'object' || Array.isArray(r)) return { error: 'not a JSON object' };
  const list = r.messages || r.conversations || r.conversation;
  if (Array.isArray(list)) {
    const messages = [];
    for (const m of list) {
      const role = ROLES[String(m?.role ?? m?.from ?? '').toLowerCase()];
      if (!role) return { error: `unknown role "${m?.role ?? m?.from ?? ''}"` };
      messages.push({ role, content: textOf(m.content ?? m.value) });
    }
    if (!messages.some((m) => m.role === 'assistant' && m.content.trim())) return { error: 'no assistant reply' };
    if (r.system && messages[0].role !== 'system') messages.unshift({ role: 'system', content: textOf(r.system) });
    return { format: r.messages ? 'chat messages' : 'ShareGPT', row: { messages } };
  }
  const low = {};
  for (const [k, v] of Object.entries(r)) low[k.toLowerCase().trim()] = v;
  const system = textOf(low.system ?? low.system_prompt ?? '');
  const chat = (format, user, reply) => {
    if (!user.trim() || !reply.trim()) return { error: 'empty question or answer' };
    const messages = [{ role: 'user', content: user }, { role: 'assistant', content: reply }];
    if (system.trim()) messages.unshift({ role: 'system', content: system });
    return { format, row: { messages } };
  };
  if ('instruction' in low && ('output' in low || 'response' in low)) {
    const extra = textOf(low.input ?? low.context ?? '');
    return chat('instructions', textOf(low.instruction) + (extra.trim() ? `\n\n${extra}` : ''), textOf(low.output ?? low.response));
  }
  for (const [a, b] of PAIRS) if (a in low && b in low) return chat(`${a} / ${b}`, textOf(low[a]), textOf(low[b]));
  if ('text' in low) return textOf(low.text).trim() ? { format: 'text', row: { text: textOf(low.text) } } : { error: 'empty text' };
  return { error: `no recognised fields (found: ${Object.keys(r).slice(0, 6).join(', ') || 'none'})` };
}

function parseCSV(text, sep) {
  const rows = [];
  let row = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  if (rows.length < 2) return [];
  const head = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const stripBom = (s) => s.replace(/^\uFEFF/, '');

async function* rowsOf(file) {
  const ext = path.extname(file).slice(1).toLowerCase();
  if (!EXTENSIONS.includes(ext)) throw new Error(`${path.basename(file)}: this file type isn't supported. Use ${EXTENSIONS.map((e) => '.' + e).join(', ')}.`);
  if (ext === 'jsonl' || ext === 'ndjson') {
    const rl = readline.createInterface({ input: fs.createReadStream(file, 'utf8'), crlfDelay: Infinity });
    let n = 0;
    for await (const raw of rl) {
      n++;
      const line = n === 1 ? stripBom(raw) : raw;
      if (!line.trim()) continue;
      let value;
      try { value = JSON.parse(line); } catch { yield { where: `line ${n}`, error: 'not valid JSON' }; continue; }
      yield { where: `line ${n}`, value };
    }
    return;
  }
  if (fs.statSync(file).size > MAX_WHOLE_FILE) throw new Error(`${path.basename(file)} is too large for this format. Convert it to .jsonl, which has no size limit.`);
  const text = stripBom(fs.readFileSync(file, 'utf8'));
  if (ext === 'txt' || ext === 'md') { yield { where: 'file', value: text }; return; }
  let list;
  if (ext === 'json') {
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error(`${path.basename(file)} is not valid JSON: ${e.message}`); }
    list = Array.isArray(data) ? data : ['data', 'train', 'rows', 'examples'].map((k) => data?.[k]).find(Array.isArray) || [data];
  } else list = parseCSV(text, ext === 'tsv' ? '\t' : ',');
  for (let i = 0; i < list.length; i++) yield { where: `row ${i + 1}`, value: list[i] };
}

const hash = (row) => crypto.createHash('sha1').update(JSON.stringify(row)).digest('base64');

// Reads files, optionally writes the normalised JSONL to `out`, and reports what was found.
async function prepare(files, { out = null, systemPrompt = '' } = {}) {
  const stats = { rows: 0, skipped: 0, formats: {}, problems: [], preview: [], hashes: new Set(), duplicates: 0 };
  const fd = out ? fs.openSync(out, 'w') : null;
  try {
    for (const file of files) {
      for await (const { where, value, error } of rowsOf(file)) {
        const n = error ? { error } : normalizeRow(value);
        if (n.error) {
          stats.skipped++;
          if (stats.problems.length < 5) stats.problems.push(`${path.basename(file)}, ${where}: ${n.error}`);
          continue;
        }
        const h = hash(n.row);
        if (stats.hashes.has(h)) stats.duplicates++;
        stats.hashes.add(h);
        if (systemPrompt.trim() && n.row.messages && n.row.messages[0].role !== 'system') n.row.messages.unshift({ role: 'system', content: systemPrompt.trim() });
        stats.rows++;
        stats.formats[n.format] = (stats.formats[n.format] || 0) + 1;
        if (stats.preview.length < 3) stats.preview.push(n.row.text ? { text: n.row.text.slice(0, 600) } : n.row);
        if (fd !== null) fs.writeSync(fd, JSON.stringify(n.row) + '\n');
      }
    }
  } finally { if (fd !== null) fs.closeSync(fd); }
  return stats;
}

// Checks both sets and warns when evaluation examples also appear in the training data.
async function inspect(trainFiles, evalFiles) {
  const train = await prepare(trainFiles);
  const evals = evalFiles.length ? await prepare(evalFiles) : null;
  const overlap = evals ? [...evals.hashes].filter((h) => train.hashes.has(h)).length : 0;
  const clean = (s) => { if (!s) return null; const { hashes, ...rest } = s; return rest; };
  return { train: clean(train), eval: clean(evals), overlap };
}

module.exports = { prepare, inspect, normalizeRow, parseCSV, EXTENSIONS };
