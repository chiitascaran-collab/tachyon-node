// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
require('./gguf.test.js');
const { prepare, inspect, normalizeRow, parseCSV } = require('../lib/dataset');
const { Hub, groupFiles, quantOf } = require('../lib/hub');
const { checkParams, safeName } = require('../lib/trainer');
const { checkTemplate } = require('../lib/gguf');
const { pickTemplate } = require('../lib/server');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tachyon-unit-'));
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
const put = (name, text) => { const p = path.join(dir, name); fs.writeFileSync(p, text); return p; };

test('training rows: every supported shape', () => {
  const chat = (r) => normalizeRow(r).row.messages.map((m) => `${m.role}:${m.content}`);
  assert.deepStrictEqual(chat({ messages: [{ role: 'user', content: 'a' }, { role: 'assistant', content: [{ type: 'text', text: 'b' }] }] }), ['user:a', 'assistant:b']);
  assert.deepStrictEqual(chat({ conversations: [{ from: 'human', value: 'a' }, { from: 'gpt', value: 'b' }], system: 's' }), ['system:s', 'user:a', 'assistant:b']);
  assert.deepStrictEqual(chat({ instruction: 'i', input: 'x', output: 'o' }), ['user:i\n\nx', 'assistant:o']);
  assert.deepStrictEqual(chat({ Question: 'q', Answer: 'a' }), ['user:q', 'assistant:a']);
  assert.deepStrictEqual(chat({ prompt: 'q', completion: 'a' }), ['user:q', 'assistant:a']);
  assert.deepStrictEqual(normalizeRow({ text: 't' }).row, { text: 't' });
  assert.match(normalizeRow({ foo: 1 }).error, /no recognised fields/);
  assert.match(normalizeRow({ messages: [{ role: 'user', content: 'a' }] }).error, /no assistant/);
  assert.match(normalizeRow({ prompt: '', completion: 'a' }).error, /empty/);
});

test('CSV with quotes, commas and line breaks', () => {
  assert.deepStrictEqual(parseCSV('q,a\r\n"one, ""two""\nthree",x\n', ','), [{ q: 'one, "two"\nthree', a: 'x' }]);
});

test('data files: bad rows are reported, overlap is found, system prompt is added', async () => {
  const t = put('t.jsonl', '\uFEFF{"prompt":"q1","response":"a1"}\nnot json\n\n{"prompt":"q2","response":"a2"}\n');
  const e = put('e.csv', 'prompt,response\nq2,a2\nq3,a3\n');
  const r = await inspect([t], [e]);
  assert.strictEqual(r.train.rows, 2); assert.strictEqual(r.train.skipped, 1);
  assert.match(r.train.problems[0], /line 2: not valid JSON/);
  assert.strictEqual(r.eval.rows, 2); assert.strictEqual(r.overlap, 1);
  const out = path.join(dir, 'out.jsonl');
  await prepare([t], { out, systemPrompt: 'S' });
  assert.strictEqual(JSON.parse(fs.readFileSync(out, 'utf8').split('\n')[0]).messages[0].content, 'S');
  await assert.rejects(prepare([put('x.pdf', '')]), /isn't supported/);
});

test('model files are grouped and named', () => {
  assert.strictEqual(quantOf('Llama-3.2-3B-Instruct.Q4_K_M.gguf'), 'Q4_K_M');
  assert.strictEqual(quantOf('Qwen3-0.6B-UD-IQ2_XXS.gguf'), 'UD-IQ2_XXS');
  assert.strictEqual(quantOf('model-f16.gguf'), 'F16');
  const f = (p, size) => ({ type: 'file', path: p, size, lfs: { oid: 'x' } });
  const g = groupFiles([f('big/m-Q8_0-00002-of-00002.gguf', 5), f('big/m-Q8_0-00001-of-00002.gguf', 5), f('m-Q4_0.gguf', 3), f('mmproj-m.gguf', 1), f('README.md', 1), f('n-00001-of-00003.gguf', 1)]);
  assert.deepStrictEqual(g.map((x) => [x.name, x.size, x.parts.length]), [['m-Q4_0.gguf', 3, 1], ['m-Q8_0.gguf', 10, 2]]);
  assert.match(g[1].parts[0].path, /00001/);
});

test('downloads resume, are checked, and keep the token private', async () => {
  const data = crypto.randomBytes(300000);
  const seen = [];
  const srv = http.createServer((q, s) => {
    seen.push({ url: q.url, range: q.headers.range, auth: q.headers.authorization });
    const from = q.headers.range ? +q.headers.range.match(/\d+/)[0] : 0;
    s.writeHead(from ? 206 : 200, { 'content-length': data.length - from }); s.end(data.subarray(from));
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const hub = new Hub({ fetch, token: () => 'secret', base });
    const group = (sha) => ({ name: 'm.gguf', parts: [{ path: 'm.gguf', size: data.length, sha256: sha }] });
    const dest = path.join(dir, 'a_b', 'm.gguf');
    fs.mkdirSync(path.dirname(dest)); fs.writeFileSync(`${dest}.part`, data.subarray(0, 1000));
    assert.strictEqual(await hub.downloadModel('a/b', group(crypto.createHash('sha256').update(data).digest('hex')), dir), dest);
    assert.ok(fs.readFileSync(dest).equals(data));
    assert.strictEqual(seen[0].range, 'bytes=1000-'); assert.strictEqual(seen[0].auth, 'Bearer secret');
    await assert.rejects(hub.downloadModel('c/d', group('0'.repeat(64)), dir), /damaged/);
    assert.deepStrictEqual(hub.headers('https://elsewhere.example/x.gguf'), {});
    assert.throws(() => hub.downloadUrl('http://x.com/a.gguf', dir), /https/);
    assert.throws(() => hub.downloadUrl('https://x.com/a.zip', dir), /\.gguf/);
    assert.strictEqual(hub.list().length, 0);
  } finally { srv.close(); srv.closeAllConnections(); }
});

test('chat markers stored as ordinary text are flagged', () => {
  const t = "<|im_start|>x<|im_end|>";
  const words = ['<|im_start|>', '<|im_end|>'];
  assert.match(checkTemplate(t, words, '<|im_end|>', [1, 1]).issues[0].text, /ordinary text/);
  assert.strictEqual(checkTemplate(t, words, '<|im_end|>', [3, 3]).issues.length, 0);
});

test('training settings are checked', () => {
  assert.strictEqual(checkParams({ epochs: '2' }).epochs, 2);
  assert.throws(() => checkParams({ learningRate: 'abc' }), /learningRate/);
  assert.throws(() => checkParams({ quant: 'nope' }), /quality/);
  assert.strictEqual(safeName('  My model: v1/2 '), 'My-model-v1-2');
  assert.strictEqual(safeName('../..'), '');
});

test('a wrong embedded template is replaced only in automatic mode', () => {
  const bad = { vocabFamily: 'llama3', chatTemplate: 'x', templateCheck: { ok: false } };
  assert.strictEqual(pickTemplate(bad, 'auto').template, 'llama3');
  assert.match(pickTemplate(bad, 'auto').notice, /different kind/);
  assert.strictEqual(pickTemplate(bad, 'chatml').template, 'chatml');
  assert.strictEqual(pickTemplate({ ...bad, templateCheck: { ok: true } }, 'auto').template, 'auto');
});
