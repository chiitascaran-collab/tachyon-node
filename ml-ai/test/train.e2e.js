// SPDX-License-Identifier: GPL-2.0-only
// Copyright (C) 2026 Mythical Legends Publishing, LLC
// End-to-end check with the real engines: set up training, fine-tune, save as GGUF, load the
// GGUF in llama-server and ask it something only the training data contains.
//
//   node test/train.e2e.js                                    # tiny local model, no download
//   node test/train.e2e.js HuggingFaceTB/SmolLM2-135M-Instruct
//   node test/train.e2e.js path/to/model.gguf                 # train on top of a GGUF file
// Set TACHYON_TEST_DIR to reuse the training environment between runs.
'use strict';
const assert = require('assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Trainer } = require('../lib/trainer');
const { LlamaServer, findServer, pickTemplate } = require('../lib/server');
const { summarize } = require('../lib/gguf');

const ROOT = path.join(__dirname, '..');
const PLAT = { win32: 'win', darwin: 'mac', linux: 'linux' }[process.platform];
const binDir = path.join(ROOT, 'bin', `${PLAT}-${process.arch}`);
const dir = path.resolve(process.env.TACHYON_TEST_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'tachyon-e2e-')));
const work = path.join(dir, `work-${process.pid}`);
const target = process.argv[2] || 'tiny';

const facts = [
  ['What is the call sign of the Tachyon Node base station?', 'The call sign is ZULU-NINE-MARMOT.'],
  ['Which colour is the emergency hatch?', 'The emergency hatch is painted bright violet.'],
  ['Who repairs the antenna?', 'Engineer Plimsoll repairs the antenna every Thursday.'],
];
const ways = ['', 'Please tell me: ', 'Quick question. ', 'Hello! '];

async function ask(model, adapter, question) {
  const s = new LlamaServer();
  s.on('notice', (n) => console.log('NOTICE:', n));
  const { template, fallbackFamily, notice } = pickTemplate(summarize(model), 'auto');
  if (notice) console.log('NOTICE:', notice);
  const r = await s.start({ serverPath: findServer({ binDir }), model, adapter, ctx: 512, gpuLayers: 0, threads: 0, template, templateDir: work, fallbackFamily });
  try {
    const res = await fetch(`http://127.0.0.1:${r.port}/v1/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: question }], max_tokens: 40, temperature: 0 }) });
    const j = await res.json();
    assert.ok(res.ok, JSON.stringify(j));
    return { text: j.choices[0].message.content, reason: j.choices[0].finish_reason };
  } finally { await s.stop(); }
}

(async () => {
  fs.mkdirSync(work, { recursive: true });
  const t = new Trainer({ root: path.join(dir, 'env'), runsDir: path.join(work, 'runs'), trainerDir: path.join(ROOT, 'trainer'), llamaTools: path.join(ROOT, 'llama-tools'), binDir, env: () => ({ HF_HOME: path.join(dir, 'hf') }) });
  t.on('event', (e) => { if (['setup', 'stage', 'eval', 'template', 'data', 'hardware', 'model'].includes(e.type)) console.log(JSON.stringify(e)); });
  if (!t.status().installed || t.status().outdated) await t.setup();
  console.log('Hardware:', JSON.stringify(t.status().hardware));

  const train = path.join(work, 'train.jsonl');
  const evals = path.join(work, 'eval.csv');
  fs.writeFileSync(train, facts.flatMap(([q, a]) => ways.map((w) => JSON.stringify({ messages: [{ role: 'user', content: w + q }, { role: 'assistant', content: a }] }))).join('\n'));
  fs.writeFileSync(evals, 'question,answer\n' + facts.map(([q, a]) => `"So, ${q}","${a}"`).join('\n'));

  let base; let params;
  const common = { batchSize: 4, gradAccum: 1, maxLength: 256, quant: 'Q8_0' };
  if (target.startsWith('tiny')) {
    const folder = path.join(work, 'tiny');
    execFileSync(t.python, [path.join(__dirname, 'make_tiny_model.py'), folder, train, ...(target === 'tiny-chatml' ? ['--chatml'] : [])], { stdio: 'inherit' });
    base = { kind: 'folder', value: folder };
    params = { ...common, method: 'full', learningRate: 3e-3, maxSteps: 150 };
  } else {
    base = target.endsWith('.gguf') ? { kind: 'gguf', value: path.resolve(target) } : { kind: 'hub', value: target };
    params = { ...common, method: 'lora', learningRate: 1e-3, maxSteps: Number(process.env.STEPS || 40) };
  }
  const run = await t.start({ name: 'e2e test', base, trainFiles: [train], evalFiles: [evals], params, outputDir: path.join(work, 'out') });
  if (run.state !== 'done') { console.error(t.log.slice(-40).join('\n')); throw new Error(run.error); }
  console.log(`Eval loss ${run.evals[0][1].toFixed(3)} -> ${run.result.bestEval.toFixed(3)} in ${Math.round((run.finished - run.started) / 1000)} s`);
  assert.ok(run.result.bestEval < run.evals[0][1] * 0.5, 'evaluation loss should at least halve');
  const info = summarize(run.result.model);
  assert.ok(info.templateCheck.ok && !info.templateCheck.issues.some((i) => /ordinary text/.test(i.text)), JSON.stringify(info.templateCheck));
  assert.strictEqual(info.quantization, 'Q8_0');

  const a = await ask(run.result.model, null, facts[0][0]);
  console.log('Trained GGUF says:', JSON.stringify(a));
  assert.match(a.text, /ZULU-NINE-MARMOT/);
  assert.strictEqual(a.reason, 'stop', 'the reply should end by itself');
  if (run.result.adapter && base.kind === 'gguf') {
    const before = await ask(base.value, null, facts[0][0]);
    const withAdapter = await ask(base.value, run.result.adapter, facts[0][0]);
    console.log('Base GGUF says:', JSON.stringify(before), '\nBase + adapter says:', JSON.stringify(withAdapter));
    assert.doesNotMatch(before.text, /MARMOT/);
    assert.match(withAdapter.text, /ZULU-NINE-MARMOT/);
  }
  if (process.env.KEEP) fs.copyFileSync(run.result.model, process.env.KEEP);
  fs.rmSync(work, { recursive: true, force: true });
  console.log('End-to-end test passed.');
})().catch((e) => { console.error('FAILED:', e.stack); process.exit(1); });
